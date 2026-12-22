import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

// GET /api/returns — my return/replacement requests
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ returns: [] }, { status: 401 });
  const returns = await db.returnRequest.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { order: { select: { code: true, id: true } } },
  });
  return NextResponse.json({
    returns: returns.map((r) => ({
      id: r.id,
      type: r.type,
      reason: r.reason,
      status: r.status,
      createdAt: r.createdAt,
      orderCode: r.order.code,
      orderId: r.order.id,
    })),
  });
}

// POST /api/returns { orderId, type: "RETURN"|"REPLACE", reason }
// Allowed on DELIVERED orders (7-day replacement policy).
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ ok: false, error: "NOT_LOGGED_IN" }, { status: 401 });
  try {
    const { orderId, type, reason } = await req.json();
    const order = await db.order.findUnique({ where: { id: String(orderId) } });
    if (!order || order.userId !== user.id) {
      return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });
    }
    if (order.status !== "DELIVERED") {
      return NextResponse.json({ ok: false, error: "NOT_DELIVERED" }, { status: 400 });
    }
    const existing = await db.returnRequest.findFirst({
      where: { orderId: order.id, status: "OPEN" },
    });
    if (existing) {
      return NextResponse.json({ ok: false, error: "ALREADY_OPEN" }, { status: 400 });
    }
    const rr = await db.returnRequest.create({
      data: {
        orderId: order.id,
        userId: user.id,
        type: type === "REPLACE" ? "REPLACE" : "RETURN",
        reason: String(reason || "").slice(0, 500) || "Not specified",
        status: "OPEN",
      },
    });
    // Notify all admins for fast handling
    const admins = await db.user.findMany({ where: { role: "ADMIN" }, select: { id: true } });
    for (const a of admins) {
      await import("@/lib/notify").then(({ notify }) =>
        notify({
          userId: a.id,
          title: `↩ ${type === "REPLACE" ? "Replacement" : "Return"} requested · ${order.code}`,
          body: `${user.name ?? user.phone}: ${rr.reason}`,
          type: "ADMIN",
          link: "/admin",
        }),
      );
    }
    return NextResponse.json({ ok: true, request: { id: rr.id, status: rr.status } });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ ok: false, error: "SERVER" }, { status: 500 });
  }
}
