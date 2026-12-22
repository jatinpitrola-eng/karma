import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { maybeAutoAdvance, COURIER, etaDate } from "@/lib/tracking";

// GET /api/track?code=ORD-2026-1001 — public order tracking (minimal, no personal data)
export async function GET(req: NextRequest) {
  const code = (req.nextUrl.searchParams.get("code") ?? "").trim().toUpperCase();
  if (!code) return NextResponse.json({ found: false }, { status: 400 });

  try {
    const raw = await db.order.findUnique({
      where: { code },
      include: { events: { orderBy: { createdAt: "asc" } }, items: { select: { qty: true } } },
    });
    if (!raw) return NextResponse.json({ found: false });

    const order = await maybeAutoAdvance(raw);
    const events = order!.status !== raw.status
      ? await db.orderEvent.findMany({ where: { orderId: order!.id }, orderBy: { createdAt: "asc" } })
      : raw.events;
    const addr = (() => {
      try {
        const a = JSON.parse(raw.addressJson || "null");
        return a?.city ? String(a.city) : "";
      } catch {
        return "";
      }
    })();

    return NextResponse.json({
      found: true,
      order: {
        code: order!.code,
        status: order!.status,
        placedAt: order!.createdAt,
        eta: etaDate(order!.createdAt),
        itemCount: raw.items.reduce((s, i) => s + i.qty, 0),
        city: addr,
        courier: { name: COURIER.name, partner: COURIER.partner, trackingId: COURIER.trackingIdFor(order!.code) },
        events: (events ?? []).map((e) => ({ status: e.status, at: e.createdAt })),
      },
    });
  } catch (e) {
    console.error("track error:", e);
    return NextResponse.json({ found: false, error: "TRACK_FAILED" }, { status: 500 });
  }
}
