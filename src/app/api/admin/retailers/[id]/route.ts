import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin, adminAudit, rateLimit } from "@/lib/admin";

// PATCH /api/admin/retailers/[id] — edit party details (name, owner, city, categories, status)
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ ok: false }, { status: 403 });
  if (!rateLimit(`party-edit:${admin.id}`, 30, 60_000)) {
    return NextResponse.json({ ok: false, error: "RATE_LIMITED" }, { status: 429 });
  }
  const { id } = await params;
  try {
    const body = await req.json();
    const data: Record<string, unknown> = {};
    if (body.businessName !== undefined) data.businessName = String(body.businessName).trim();
    if (body.ownerName !== undefined) data.ownerName = String(body.ownerName).trim();
    if (body.city !== undefined) data.city = String(body.city).trim();
    if (body.categorySlugs !== undefined) data.categorySlugs = String(body.categorySlugs).trim();
    if (body.status !== undefined && ["PENDING", "APPROVED", "BLOCKED"].includes(body.status)) {
      data.status = body.status;
    }
    const retailer = await db.retailer.update({ where: { id }, data });
    // keep the login user's name in sync with the owner name
    if (body.ownerName !== undefined && retailer.userId) {
      await db.user.update({ where: { id: retailer.userId }, data: { name: String(body.ownerName).trim() } }).catch(() => {});
    }
    await adminAudit(admin.phone, "PARTY_EDIT", `${retailer.businessName} — ${Object.keys(data).join(", ")}`);
    return NextResponse.json({ ok: true, retailer: { id: retailer.id, businessName: retailer.businessName } });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ ok: false, error: "SERVER" }, { status: 500 });
  }
}

// DELETE /api/admin/retailers/[id] — remove party: BLOCK + deactivate their
// products (soft remove keeps historical orders intact).
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ ok: false }, { status: 403 });
  const { id } = await params;
  try {
    const retailer = await db.retailer.update({
      where: { id },
      data: { status: "BLOCKED" },
      include: { _count: { select: { products: true } } },
    });
    await db.product.updateMany({ where: { retailerId: id }, data: { active: false } });
    await adminAudit(admin.phone, "PARTY_REMOVE", `${retailer.businessName} blocked, ${retailer._count.products} products deactivated`);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ ok: false, error: "SERVER" }, { status: 500 });
  }
}
