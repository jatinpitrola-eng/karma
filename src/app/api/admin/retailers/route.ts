import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin, adminAudit, rateLimit } from "@/lib/admin";

// GET /api/admin/retailers — all retailers (parties) with product counts
export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ retailers: [] }, { status: 403 });

  const retailers = await db.retailer.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    include: { _count: { select: { products: true } } },
  });
  return NextResponse.json({
    retailers: retailers.map((r) => ({
      id: r.id,
      businessName: r.businessName,
      ownerName: r.ownerName,
      phone: r.phone,
      city: r.city,
      categorySlugs: r.categorySlugs,
      status: r.status,
      createdAt: r.createdAt,
      productCount: r._count.products,
    })),
  });
}

// POST /api/admin/retailers — add a party (seller) with full details.
// Creates the login user (OTP on their phone) + the retailer profile (APPROVED).
export async function POST(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ ok: false }, { status: 403 });
  if (!rateLimit(`party-add:${admin.id}`, 10, 60_000)) {
    return NextResponse.json({ ok: false, error: "RATE_LIMITED" }, { status: 429 });
  }
  try {
    const body = await req.json();
    const businessName = String(body.businessName || "").trim();
    const ownerName = String(body.ownerName || "").trim();
    const phone = String(body.phone || "").replace(/\D/g, "");
    const city = String(body.city || "").trim();
    const categorySlugs = String(body.categorySlugs || "").trim() || "chains";
    if (!businessName || !ownerName || phone.length !== 10 || !city) {
      return NextResponse.json({ ok: false, error: "INVALID_FIELDS" }, { status: 400 });
    }
    const existingUser = await db.user.findUnique({ where: { phone } });
    if (existingUser) {
      return NextResponse.json({ ok: false, error: "PHONE_EXISTS" }, { status: 400 });
    }
    const user = await db.user.create({ data: { phone, name: ownerName, role: "RETAILER" } });
    const retailer = await db.retailer.create({
      data: {
        phone,
        businessName,
        ownerName,
        city,
        categorySlugs,
        status: body.status === "PENDING" ? "PENDING" : "APPROVED",
        userId: user.id,
      },
    });
    await adminAudit(admin.phone, "PARTY_ADD", `${businessName} (+91 ${phone}, ${city})`);
    await import("@/lib/notify").then(({ notify }) =>
      notify({
        userId: user.id,
        title: "Welcome to KARMA Seller Hub 🛍",
        body: `${admin.phone} added your party "${businessName}". Login with OTP 1234 (demo) to manage products.`,
        type: "RETAILER",
        link: "/seller",
      }),
    );
    return NextResponse.json({ ok: true, retailer: { id: retailer.id, businessName: retailer.businessName } });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ ok: false, error: "SERVER" }, { status: 500 });
  }
}
