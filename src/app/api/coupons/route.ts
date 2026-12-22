import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/coupons — active coupons for the checkout offers hub
export async function GET(_req: NextRequest) {
  const coupons = await db.coupon.findMany({
    where: { active: true },
    orderBy: { minOrder: "asc" },
    select: { code: true, title: true, type: true, value: true, minOrder: true },
  });
  return NextResponse.json({ coupons });
}
