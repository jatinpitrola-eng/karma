import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";

// GET /api/admin/audit — recent admin actions (trail)
export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ audit: [] }, { status: 403 });
  const audit = await db.adminAudit.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
  return NextResponse.json({ audit });
}
