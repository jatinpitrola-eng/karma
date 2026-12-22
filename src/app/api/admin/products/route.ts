import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin, adminAudit, rateLimit } from "@/lib/admin";

// GET /api/admin/products — all products from every retailer
export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ products: [] }, { status: 403 });

  const products = await db.product.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      retailer: { select: { businessName: true, city: true, status: true } },
      category: { select: { slug: true, name: true, nameHi: true, nameGu: true } },
      vehicles: { include: { vehicle: { select: { brand: true, model: true } } } },
    },
  });
  return NextResponse.json({
    products: products.map((p) => ({
      id: p.id,
      name: p.name,
      partNumber: p.partNumber,
      price: p.price,
      mrp: p.mrp,
      stock: p.stock,
      active: p.active,
      images: p.images,
      retailer: p.retailer,
      category: p.category,
      vehicleCount: p.vehicles.length,
    })),
  });
}

// POST /api/admin/products — add a product for any party (seller)
export async function POST(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ ok: false }, { status: 403 });
  if (!rateLimit(`product-add:${admin.id}`, 20, 60_000)) {
    return NextResponse.json({ ok: false, error: "RATE_LIMITED" }, { status: 429 });
  }
  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const partNumber = String(body.partNumber || "").trim() || `KP-${Date.now().toString(36).toUpperCase()}`;
    const price = Number(body.price);
    const mrp = Number(body.mrp) || price;
    const retailerId = String(body.retailerId || "");
    const categoryId = String(body.categoryId || "");
    if (!name || !price || price <= 0 || !retailerId || !categoryId) {
      return NextResponse.json({ ok: false, error: "INVALID_FIELDS" }, { status: 400 });
    }
    const retailer = await db.retailer.findUnique({ where: { id: retailerId } });
    const category = await db.category.findUnique({ where: { id: categoryId } });
    if (!retailer || !category) {
      return NextResponse.json({ ok: false, error: "BAD_REF" }, { status: 400 });
    }
    const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${Date.now().toString(36)}`.slice(0, 70);
    const product = await db.product.create({
      data: {
        key: `admin-${slug}`,
        slug,
        name,
        partNumber,
        description: String(body.description || "").trim(),
        categoryId,
        retailerId,
        price: Math.round(price),
        mrp: Math.max(Math.round(mrp), Math.round(price)),
        stock: Math.max(0, Number(body.stock) || 10),
        images: JSON.stringify([{ url: "", gradient: category.gradient }]),
        active: true,
      },
    });
    await adminAudit(admin.phone, "PRODUCT_ADD", `${name} (${partNumber}) → ${retailer.businessName}`);
    return NextResponse.json({ ok: true, product: { id: product.id, slug: product.slug } });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ ok: false, error: "SERVER" }, { status: 500 });
  }
}
