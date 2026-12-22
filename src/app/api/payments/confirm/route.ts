import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

// POST /api/payments/confirm { orderId }
// KARMA Pay demo gateway callback: marks the PENDING payment + order as PAID.
// Owner-only; the demo UI calls this after the simulated payment succeeds.
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ ok: false, error: "NOT_LOGGED_IN" }, { status: 401 });
  try {
    const { orderId } = await req.json();
    const order = await db.order.findUnique({
      where: { id: String(orderId) },
      include: { payments: true },
    });
    if (!order || order.userId !== user.id) {
      return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });
    }
    if (order.paymentMethod === "COD") {
      return NextResponse.json({ ok: false, error: "COD_ORDER" }, { status: 400 });
    }
    if (order.paymentStatus === "PAID") {
      return NextResponse.json({ ok: true, ref: order.paymentRef, alreadyPaid: true });
    }

    const payment = order.payments.find((p) => p.status === "PENDING") ?? order.payments[0];
    const ref = payment?.ref ?? `PAY-${Date.now().toString(36).toUpperCase()}`;

    if (payment) {
      await db.payment.update({
        where: { id: payment.id },
        data: { status: "PAID" },
      });
    }
    await db.order.update({
      where: { id: order.id },
      data: { paymentStatus: "PAID", paymentRef: ref },
    });

    const { notify } = await import("@/lib/notify");
    await notify({
      userId: user.id,
      title: `Payment received · ${order.code}`,
      body: `${order.paymentMethod} payment confirmed. Ref: ${ref}`,
      type: "ORDER",
      link: `/orders/${order.id}`,
    });

    return NextResponse.json({ ok: true, ref });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ ok: false, error: "SERVER" }, { status: 500 });
  }
}
