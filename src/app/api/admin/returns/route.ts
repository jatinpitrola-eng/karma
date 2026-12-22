import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin, adminAudit } from "@/lib/admin";

// GET /api/admin/returns — all return/replacement requests
export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ returns: [] }, { status: 403 });
  const returns = await db.returnRequest.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      order: { select: { code: true, total: true } },
    },
  });
  const users = await db.user.findMany({
    where: { id: { in: returns.map((r) => r.userId) } },
    select: { id: true, name: true, phone: true },
  });
  const byUser = new Map(users.map((u) => [u.id, u]));
  return NextResponse.json({
    returns: returns.map((r) => ({
      id: r.id,
      type: r.type,
      reason: r.reason,
      status: r.status,
      createdAt: r.createdAt,
      orderCode: r.order.code,
      orderTotal: r.order.total,
      user: byUser.get(r.userId) ?? null,
    })),
  });
}

// PATCH /api/admin/returns { id, status: "APPROVED"|"REJECTED", resolution? }
export async function PATCH(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ ok: false }, { status: 403 });
  try {
    const { id, status, resolution } = await req.json();
    if (!["APPROVED", "REJECTED"].includes(status)) {
      return NextResponse.json({ ok: false, error: "BAD_STATUS" }, { status: 400 });
    }
    const rr = await db.returnRequest.update({
      where: { id: String(id) },
      data: { status, resolution: String(resolution || "") },
      include: { order: { select: { code: true } } },
    });
    await adminAudit(admin.phone, "RETURN_UPDATE", `${rr.order.code} → ${status}`);
    await import("@/lib/notify").then(({ notify }) =>
      notify({
        userId: rr.userId,
        title: status === "APPROVED" ? `✅ ${rr.type === "REPLACE" ? "Replacement" : "Return"} approved` : `❌ Request declined · ${rr.order.code}`,
        body: resolution || (status === "APPROVED" ? "Pickup will be arranged shortly." : "Contact support for details."),
        type: "ORDER",
        link: `/orders/${rr.orderId}`,
      }),
    );
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ ok: false, error: "SERVER" }, { status: 500 });
  }
}
