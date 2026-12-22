import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { couponDiscount } from "@/lib/coins";

// POST /api/coupon { code, itemsTotal, deliveryFee? }
// DB-backed validation (seeded coupons) with legacy DEMO10 fallback.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const c = String(body.code || "").trim().toUpperCase();
    const itemsTotal = Number(body.itemsTotal || 0);
    const deliveryFee = Number(body.deliveryFee ?? (itemsTotal >= 999 ? 0 : 49));
    if (!c) return NextResponse.json({ ok: false, error: "INVALID_COUPON" }, { status: 400 });

    const row = await db.coupon.findUnique({ where: { code: c } });
    if (row && row.active) {
      const d = couponDiscount(row, itemsTotal, deliveryFee);
      if (!d) {
        return NextResponse.json(
          { ok: false, error: "MIN_ORDER", minOrder: row.minOrder },
          { status: 400 },
        );
      }
      return NextResponse.json({
        ok: true,
        code: row.code,
        title: row.title,
        type: row.type,
        discount: d.discount,
        freeShip: d.freeShip,
      });
    }
    if (c === "DEMO10") {
      return NextResponse.json({ ok: true, code: "DEMO10", type: "PERCENT", discount: Math.round(itemsTotal * 0.1), freeShip: false });
    }
    return NextResponse.json({ ok: false, error: "INVALID_COUPON" }, { status: 400 });
  } catch {
    return NextResponse.json({ ok: false, error: "INVALID_COUPON" }, { status: 400 });
  }
}
