import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { notify } from "@/lib/notify";
import { maybeAutoAdvance } from "@/lib/tracking";

// Parse the order's address snapshot (legacy orders may hold empty/invalid JSON)
function parseAddressSnapshot(json: string) {
  try {
    const a = JSON.parse(json || "null");
    if (a && typeof a === "object" && !Array.isArray(a)) {
      const addr = {
        name: String(a.name ?? ""),
        phone: String(a.phone ?? ""),
        pincode: String(a.pincode ?? ""),
        line: String(a.line ?? ""),
        city: String(a.city ?? ""),
        state: String(a.state ?? ""),
      };
      if (addr.name || addr.line || addr.city || addr.pincode) return addr;
    }
  } catch {}
  return null;
}

// GET /api/orders/[id] — order detail (owner, retailer with items, or admin)
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ order: null }, { status: 401 });
  const { id } = await params;

  const order = await db.order.findUnique({
    where: { id },
    include: {
      items: true,
      events: { orderBy: { createdAt: "asc" } },
      user: { select: { id: true, name: true, phone: true } },
    },
  });
  if (!order) return NextResponse.json({ order: null }, { status: 404 });

  // KARMA Express simulation: advance in-flight orders as time passes (best-effort)
  const advanced = (await maybeAutoAdvance(order)) ?? order;
  const events = advanced.status !== order.status
    ? await db.orderEvent.findMany({ where: { orderId: id }, orderBy: { createdAt: "asc" } })
    : order.events;
  const current = { ...order, status: advanced.status, events };

  // Attach seller store names to each line item (OrderItem keeps retailerId snapshot)
  const retailerIds = [...new Set(current.items.map((i) => i.retailerId).filter((x): x is string => !!x))];
  const retailers = retailerIds.length
    ? await db.retailer.findMany({ where: { id: { in: retailerIds } }, select: { id: true, businessName: true, city: true } })
    : [];
  const storeById = new Map(retailers.map((r) => [r.id, r]));
  const itemsWithStore = current.items.map((i) => ({
    ...i,
    storeName: i.retailerId ? storeById.get(i.retailerId)?.businessName ?? null : null,
  }));

  const isOwner = current.userId === user.id;
  const isAdmin = user.role === "ADMIN";
  let isSelling = false;
  if (user.role === "RETAILER") {
    const myRetailer = await db.retailer.findUnique({ where: { userId: user.id } });
    isSelling = !!myRetailer && current.items.some((i) => i.retailerId === myRetailer.id);
  }
  if (!isOwner && !isAdmin && !isSelling) {
    return NextResponse.json({ order: null }, { status: 403 });
  }
  return NextResponse.json({
    order: { ...current, items: itemsWithStore, address: parseAddressSnapshot(current.addressJson) },
  });
}

// POST /api/orders/[id]/cancel is handled via PATCH here — cancel order (owner while PLACED/CONFIRMED, admin always)
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  const { id } = await params;
  const order = await db.order.findUnique({ where: { id }, include: { items: true } });
  if (!order) return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });

  const isOwner = order.userId === user.id;
  const isAdmin = user.role === "ADMIN";
  if (!isOwner && !isAdmin) return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });

  if (order.status !== "PLACED" && order.status !== "CONFIRMED") {
    return NextResponse.json({ ok: false, error: "CANCEL_NOT_ALLOWED" }, { status: 400 });
  }
  if (order.status === "CANCELLED") return NextResponse.json({ ok: true });

  // restore stock
  for (const item of order.items) {
    if (item.productId) {
      await db.product.update({
        where: { id: item.productId },
        data: { stock: { increment: item.qty } },
      }).catch(() => {});
    }
  }

  // KarmaCoins refund on cancel (redeemed coins go back, earned coins are pulled back)
  if (order.coinsUsed > 0 || order.coinsEarned > 0) {
    const owner = await db.user.findUnique({ where: { id: order.userId }, select: { coins: true } });
    if (owner) {
      await db.user.update({
        where: { id: order.userId },
        data: { coins: Math.max(0, owner.coins + order.coinsUsed - order.coinsEarned) },
      });
    }
  }

  const updated = await db.order.update({
    where: { id },
    data: {
      status: "CANCELLED",
      paymentStatus: order.paymentStatus === "PAID" ? "PAID" : "CANCELLED",
      events: {
        create: {
          status: "CANCELLED",
          note: order.paymentStatus === "PAID"
            ? `Order cancelled · refund to source (demo) · ref ${order.paymentRef ?? "—"}`
            : "Order cancelled",
        },
      },
    },
  });

  // Notify customer
  await notify({
    userId: order.userId,
    title: `Order ${order.code} cancelled`,
    body: "Your order has been cancelled successfully.",
    type: "ORDER",
    link: `/orders/${id}`,
  });

  return NextResponse.json({ ok: true, order: updated });
}
