import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { clearCartCookie, parseCart } from "@/lib/cart-cookie";
import { notify } from "@/lib/notify";
import { maybeAutoAdvance } from "@/lib/tracking";
import { couponDiscount, coinsRedeemable, coinsEarn } from "@/lib/coins";

// GET /api/orders — my orders
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ orders: [] }, { status: 401 });
  const orders = await db.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      items: { select: { id: true, name: true, image: true, price: true, qty: true } },
      events: { orderBy: { createdAt: "asc" } },
    },
  });
  // KARMA Express simulation: advance in-flight orders as time passes (best-effort)
  const advanced = await Promise.all(orders.map((o) => maybeAutoAdvance(o)));
  const changed = advanced.some((o, i) => o && o.status !== orders[i].status);
  const events = changed
    ? await db.orderEvent.findMany({
        where: { orderId: { in: advanced.map((o) => o!.id) } },
        orderBy: { createdAt: "asc" },
      })
    : [];
  const eventsByOrder = new Map<string, typeof events>();
  for (const e of events) {
    const list = eventsByOrder.get(e.orderId) ?? [];
    list.push(e);
    eventsByOrder.set(e.orderId, list);
  }
  return NextResponse.json({
    orders: advanced.map((o, i) => ({
      id: o!.id,
      code: o!.code,
      status: o!.status,
      total: o!.total,
      itemsTotal: o!.itemsTotal,
      deliveryFee: o!.deliveryFee,
      discount: o!.discount,
      couponCode: o!.couponCode,
      paymentMethod: o!.paymentMethod,
      paymentStatus: o!.paymentStatus,
      createdAt: o!.createdAt,
      items: o!.items,
      events: eventsByOrder.get(o!.id) ?? orders[i].events,
    })),
  });
}

// POST /api/orders — place order from cart
// body: { addressId?, address?, paymentMethod: "COD"|"UPI"|"CARD"|"NETBANKING",
//         couponCode?, useCoins? }
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ ok: false, error: "NOT_LOGGED_IN" }, { status: 401 });

  try {
    const body = await req.json();
    const ONLINE = new Set(["UPI", "CARD", "NETBANKING"]);
    const paymentMethod = ONLINE.has(body.paymentMethod) ? body.paymentMethod : "COD";

    // Cart source: signed cart cookie (serverless-safe). Legacy DB rows are
    // still honoured if the cookie is absent (seeded demo carts).
    let lines = parseCart(req);
    let dbCartRows: { productId: string; qty: number }[] = [];
    if (lines.length === 0) {
      const rows = await db.cartItem.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        select: { productId: true, qty: true },
      });
      dbCartRows = rows;
      lines = rows.map((r) => ({ productId: r.productId, qty: r.qty }));
    }
    if (lines.length === 0) {
      return NextResponse.json({ ok: false, error: "EMPTY_CART" }, { status: 400 });
    }
    const products = await db.product.findMany({
      where: { id: { in: lines.map((l) => l.productId) } },
      include: { retailer: true },
    });
    const byId = new Map(products.map((p) => [p.id, p]));
    const cartItems = lines
      .map((l) => ({ productId: l.productId, qty: l.qty, product: byId.get(l.productId) }))
      .filter((x): x is { productId: string; qty: number; product: NonNullable<(typeof products)[number]> } =>
        Boolean(x.product),
      );
    if (cartItems.length === 0) {
      return NextResponse.json({ ok: false, error: "EMPTY_CART" }, { status: 400 });
    }
    const invalid = cartItems.find((i) => !i.product.active || i.qty > i.product.stock);
    if (invalid) {
      return NextResponse.json({ ok: false, error: "STOCK_CHANGED" }, { status: 400 });
    }

    // Resolve address
    let address = body.address;
    if (body.addressId) {
      const a = await db.address.findFirst({ where: { id: String(body.addressId), userId: user.id } });
      if (a) address = { name: a.name, phone: a.phone, pincode: a.pincode, line: a.line, city: a.city, state: a.state };
    }
    if (!address || !address.name || !address.phone || !address.pincode || !address.line || !address.city) {
      return NextResponse.json({ ok: false, error: "ADDRESS_REQUIRED" }, { status: 400 });
    }

    // Totals
    const itemsTotal = cartItems.reduce((s, i) => s + i.product.price * i.qty, 0);
    let deliveryFee = itemsTotal >= 999 ? 0 : 49;

    // Coupon — DB-backed (seeded), with legacy hard-coded DEMO10 fallback
    let discount = 0;
    let couponCode: string | null = null;
    const requestedCode = body.couponCode ? String(body.couponCode).trim().toUpperCase() : "";
    if (requestedCode) {
      const c = await db.coupon.findUnique({ where: { code: requestedCode } });
      if (c && c.active) {
        const d = couponDiscount(c, itemsTotal, deliveryFee);
        if (d) {
          couponCode = c.code;
          discount = d.discount;
          if (d.freeShip) deliveryFee = 0;
          await db.coupon.update({ where: { id: c.id }, data: { usedCount: { increment: 1 } } });
        }
      } else if (requestedCode === "DEMO10") {
        couponCode = "DEMO10";
        discount = Math.round(itemsTotal * 0.1);
      }
    }

    // KarmaCoins — redeem up to 20% of items value (1 coin = ₹1)
    const me = await db.user.findUnique({ where: { id: user.id }, select: { coins: true } });
    const coinsUsed = body.useCoins && me ? coinsRedeemable(me.coins, itemsTotal) : 0;
    if (coinsUsed > 0 && discount > 0) {
      // keep the combined discount sane: never below ₹1 of items value
      const maxOff = Math.max(0, itemsTotal - 1);
      const over = discount + coinsUsed - maxOff;
      if (over > 0) discount = Math.max(0, discount - over);
    }

    const total = Math.max(1, itemsTotal + deliveryFee - discount - coinsUsed);
    const earn = coinsEarn(total);

    // Order code
    const seq = (await db.order.count()) + 1;
    const code = `ORD-2026-${String(1000 + seq)}`;

    const order = await db.order.create({
      data: {
        code,
        userId: user.id,
        addressJson: JSON.stringify(address),
        itemsTotal,
        deliveryFee,
        discount,
        couponCode,
        coinsUsed,
        coinsEarned: earn,
        total,
        paymentMethod,
        paymentStatus: "PENDING",
        status: "PLACED",
        items: {
          create: cartItems.map((i) => ({
            productId: i.productId,
            retailerId: i.product.retailerId,
            name: i.product.name,
            image: i.product.images,
            price: i.product.price,
            qty: i.qty,
          })),
        },
        events: { create: { status: "PLACED", note: "Order placed successfully" } },
      },
      include: { items: true },
    });

    // Online payment: create a KARMA Pay payment record (PENDING until the
    // gateway page confirms). COD: stays pending until delivery.
    if (ONLINE.has(paymentMethod)) {
      await db.payment.create({
        data: {
          orderId: order.id,
          ref: `PAY-${Date.now().toString(36).toUpperCase()}${Math.floor(Math.random() * 90 + 10)}`,
          method: paymentMethod,
          amount: total,
          status: "PENDING",
        },
      });
    }

    // KarmaCoins ledger: deduct redeemed, add earned
    if (coinsUsed > 0 || earn > 0) {
      await db.user.update({
        where: { id: user.id },
        data: { coins: (me?.coins ?? 0) - coinsUsed + earn },
      });
    }

    // Decrement stock
    for (const i of cartItems) {
      await db.product.update({
        where: { id: i.productId },
        data: { stock: { decrement: i.qty } },
      });
    }

    // Clear cart (signed cookie + legacy DB rows)
    try {
      await db.cartItem.deleteMany({ where: { userId: user.id } });
    } catch {
      /* best-effort */
    }

    // Notify every retailer with products in this order (LIVE new order)
    const retailerUserIds = new Set<string>();
    for (const i of cartItems) {
      if (i.product.retailer?.userId) retailerUserIds.add(i.product.retailer.userId);
    }
    for (const rid of retailerUserIds) {
      await notify({
        userId: rid,
        title: "🛒 New Order received!",
        body: `Order ${code} — check your Seller Hub for details.`,
        type: "ORDER",
        link: "/seller/orders",
      });
    }

    // Notify customer
    await notify({
      userId: user.id,
      title: `Order ${code} placed`,
      body:
        coinsUsed > 0
          ? `You redeemed ${coinsUsed} KarmaCoins and earned ${earn} more.`
          : "We have received your order. You will get updates at every step.",
      type: "ORDER",
      link: `/orders/${order.id}`,
    });

    const res = NextResponse.json({
      ok: true,
      orderId: order.id,
      code,
      needsPayment: ONLINE.has(paymentMethod),
      coinsUsed,
      coinsEarned: earn,
    });
    clearCartCookie(res);
    return res;
  } catch (e) {
    console.error(e);
    return NextResponse.json({ ok: false, error: "SERVER" }, { status: 500 });
  }
}
