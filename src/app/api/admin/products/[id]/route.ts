import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin, adminAudit, rateLimit } from "@/lib/admin";

// PATCH /api/admin/products/[id] — edit / enable / disable any product
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ ok: false }, { status: 403 });
  const { id } = await params;
  const body = await req.json();

  const data: Record<string, unknown> = {};
  if (body.name !== undefined) data.name = body.name;
  if (body.partNumber !== undefined) data.partNumber = body.partNumber;
  if (body.price !== undefined) data.price = Number(body.price);
  if (body.mrp !== undefined) data.mrp = Number(body.mrp);
  if (body.stock !== undefined) data.stock = Number(body.stock);
  if (body.active !== undefined) data.active = !!body.active;

  const product = await db.product.update({ where: { id }, data });
  await adminAudit(admin.phone, "PRODUCT_EDIT", `${product.name} — ${Object.keys(data).join(", ")}`);
  return NextResponse.json({ ok: true, product });
}

// DELETE /api/admin/products/[id] — remove product. Real delete when no order
// history references it; otherwise soft-remove (deactivate + zero stock) so
// past orders keep their snapshots.
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ ok: false }, { status: 403 });
  if (!rateLimit(`product-del:${admin.id}`, 20, 60_000)) {
    return NextResponse.json({ ok: false, error: "RATE_LIMITED" }, { status: 429 });
  }
  const { id } = await params;
  try {
    const product = await db.product.delete({ where: { id } });
    await adminAudit(admin.phone, "PRODUCT_REMOVE", `${product.name} (deleted)`);
    return NextResponse.json({ ok: true, deleted: true });
  } catch {
    const product = await db.product.update({ where: { id }, data: { active: false, stock: 0 } });
    await adminAudit(admin.phone, "PRODUCT_REMOVE", `${product.name} (deactivated — has order history)`);
    return NextResponse.json({ ok: true, deleted: false, deactivated: true });
  }
}
