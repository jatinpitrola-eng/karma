import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

// GET /api/products/[id]/reviews — real ratings & reviews for a product (id or slug)
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const product = await db.product.findFirst({ where: { OR: [{ id }, { slug: id }] }, select: { id: true } });
    if (!product) return NextResponse.json({ reviews: [], stats: null }, { status: 404 });

    const reviews = await db.review.findMany({
      where: { productId: product.id },
      orderBy: { createdAt: "desc" },
      take: 30,
    });

    const count = reviews.length;
    const dist: Record<string, number> = { "5": 0, "4": 0, "3": 0, "2": 0, "1": 0 };
    let sum = 0;
    for (const r of reviews) {
      dist[String(r.rating)] = (dist[String(r.rating)] ?? 0) + 1;
      sum += r.rating;
    }
    const stats = count ? { avg: Math.round((sum / count) * 10) / 10, count, dist } : { avg: 0, count: 0, dist };

    return NextResponse.json({
      reviews: reviews.map((r) => ({
        id: r.id,
        name: r.name,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt,
      })),
      stats,
    });
  } catch (e) {
    console.error("reviews GET error:", e);
    return NextResponse.json({ reviews: [], stats: { avg: 0, count: 0, dist: {} } });
  }
}

// POST /api/products/[id]/reviews — write a review (session optional; guests need a name)
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const product = await db.product.findFirst({ where: { OR: [{ id }, { slug: id }] }, select: { id: true } });
    if (!product) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

    const body = await req.json();
    const rating = Math.round(Number(body?.rating));
    const comment = String(body?.comment ?? "").trim().slice(0, 600);
    const user = await getSessionUser(req);

    let name = String(body?.name ?? "").trim().slice(0, 40);
    if (user) name = name || (user.name ? `${user.name}` : `Customer ${user.phone.slice(-4)}`);
    if (!name) return NextResponse.json({ error: "NAME_REQUIRED" }, { status: 400 });
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return NextResponse.json({ error: "BAD_RATING" }, { status: 400 });
    if (comment.length < 4) return NextResponse.json({ error: "COMMENT_TOO_SHORT" }, { status: 400 });

    const created = await db.review.create({
      data: { productId: product.id, userId: user?.id ?? null, name, rating, comment },
    });

    // recompute stats
    const agg = await db.review.aggregate({ where: { productId: product.id }, _avg: { rating: true }, _count: true });
    return NextResponse.json({
      ok: true,
      review: { id: created.id, name: created.name, rating: created.rating, comment: created.comment, createdAt: created.createdAt },
      stats: { avg: Math.round((agg._avg.rating ?? 0) * 10) / 10, count: agg._count },
    });
  } catch (e) {
    console.error("reviews POST error:", e);
    return NextResponse.json({ error: "REVIEW_FAILED" }, { status: 500 });
  }
}
