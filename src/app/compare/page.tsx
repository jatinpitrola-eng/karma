"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ShoppingCart, Trash2, BadgeCheck, Package, Store } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { formatINR, discountPct, parseImages, PART_PLACEHOLDER } from "@/lib/format";
import { useCompare } from "@/lib/compare";
import { useSession } from "@/lib/store";
import { PartImg } from "@/components/product/part-img";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

// Full detail fetched per compared product (slug or id both accepted by the API)
type Detail = {
  id: string;
  slug: string;
  name: string;
  partNumber: string;
  price: number;
  mrp: number;
  stock: number;
  images: string;
  category: { name: string } | null;
  retailer: { businessName: string; city: string } | null;
  vehicles: { id: string; brand: string; model: string; type: string }[];
};

export default function ComparePage() {
  const { t } = useI18n();
  const router = useRouter();
  const items = useCompare((s) => s.items);
  const hydrated = useCompare((s) => s.hydrated);
  const remove = useCompare((s) => s.remove);
  const clear = useCompare((s) => s.clear);
  const [details, setDetails] = useState<Record<string, Detail | null>>({});
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!hydrated) useCompare.getState().hydrate();
  }, [hydrated]);

  useEffect(() => {
    for (const it of items) {
      if (it.id in details) continue;
      setDetails((d) => ({ ...d, [it.id]: d[it.id] ?? null }));
      fetch(`/api/products/${it.id}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d) => setDetails((prev) => ({ ...prev, [it.id]: d.product ?? null })))
        .catch(() => setDetails((prev) => ({ ...prev, [it.id]: null })));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  const addToCart = async (d: Detail) => {
    setBusy(d.id);
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: d.id, qty: 1 }),
      });
      if (res.status === 401) {
        const { toast } = await import("sonner");
        toast.error(t("compare.loginNeeded"));
        router.push("/auth/login");
        return;
      }
      const data = await res.json();
      if (data.ok) {
        useSession.getState().setCartCount(data.cartCount ?? 0);
        const { toast } = await import("sonner");
        toast.success(t("product.addedToCart"));
      } else {
        const { toast } = await import("sonner");
        toast.error(t("product.outOfStock"));
      }
    } finally {
      setBusy(null);
    }
  };

  const cols = items.map((it) => ({ item: it, d: details[it.id] }));

  return (
    <div className="mx-auto w-full max-w-5xl px-3 pb-24 pt-3">
      <div className="mb-3 flex items-center gap-2">
        <Link href="/" aria-label={t("common.back")} className="grid h-9 w-9 place-items-center rounded-full hover:bg-muted">
          <ArrowLeft className="h-5 w-5 text-fk-text" />
        </Link>
        <h1 className="text-lg font-extrabold text-fk-text">{t("compare.title")}</h1>
        {items.length > 0 && (
          <Button variant="ghost" size="sm" className="ml-auto h-8 gap-1 text-xs text-red-600 hover:bg-red-50 hover:text-red-700" onClick={clear}>
            <Trash2 className="h-3.5 w-3.5" /> {t("compare.clear")}
          </Button>
        )}
      </div>

      {!hydrated || items.length === 0 ? (
        <div className="grid place-items-center rounded-md bg-card py-16 text-center shadow-fk">
          <p className="text-base font-bold text-fk-text">{t("compare.empty")}</p>
          <p className="mt-1 text-xs text-fk-muted">{t("compare.emptySub")}</p>
          <Button className="mt-4 h-10 bg-fk-blue px-5 font-bold text-white hover:bg-fk-blue-dark" onClick={() => router.push("/")}>
            {t("compare.explore")}
          </Button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md bg-card shadow-fk">
          <table className="w-full min-w-[560px] border-collapse text-left">
            <thead>
              <tr>
                <th className="w-24 border-b border-border p-2 align-top text-[10px] font-bold uppercase tracking-wide text-fk-muted">
                  {t("compare.title")}
                </th>
                {cols.map(({ item, d }) => {
                  const off = d ? discountPct(d.price, d.mrp) : 0;
                  const img = parseImages((d?.images ?? item.images) || "[]")[0];
                  return (
                    <th key={item.id} className="min-w-[150px] border-b border-border p-2 align-top">
                      <div className="relative">
                        <PartImg src={img?.url ?? PART_PLACEHOLDER} alt={item.name} className="h-24 w-full rounded object-cover" />
                        <button
                          aria-label={t("compare.remove")}
                          className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-white/85 text-red-600 shadow-fk"
                          onClick={() => remove(item.id)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                      <Link href={`/product/${d?.slug ?? item.slug}`} className="mt-1.5 line-clamp-2 block text-xs font-bold leading-snug text-fk-text hover:text-fk-blue">
                        {d?.name ?? item.name}
                      </Link>
                      {d && (
                        <>
                          <div className="mt-1 flex flex-wrap items-baseline gap-1">
                            <span className="text-sm font-extrabold text-fk-text">{formatINR(d.price)}</span>
                            {off > 0 && (
                              <>
                                <span className="text-[10px] text-fk-muted line-through">{formatINR(d.mrp)}</span>
                                <span className="text-[11px] font-bold text-fk-green">{t("common.off", { n: off })}</span>
                              </>
                            )}
                          </div>
                          <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-fk-muted">
                            <Store className="h-2.5 w-2.5 text-fk-blue" aria-hidden /> {item.retailerName ?? d.retailer?.businessName ?? "—"}
                          </span>
                        </>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="text-[11px]">
              <tr>
                <td className="border-b border-border/60 p-2 font-bold text-fk-muted">{t("compare.partNumber")}</td>
                {cols.map(({ item, d }) => (
                  <td key={item.id} className="border-b border-border/60 p-2 font-mono text-fk-text">{d?.partNumber ?? "—"}</td>
                ))}
              </tr>
              <tr>
                <td className="border-b border-border/60 p-2 font-bold text-fk-muted">{t("compare.category")}</td>
                {cols.map(({ item, d }) => (
                  <td key={item.id} className="border-b border-border/60 p-2 text-fk-text">{d?.category?.name ?? "—"}</td>
                ))}
              </tr>
              <tr>
                <td className="border-b border-border/60 p-2 font-bold text-fk-muted">{t("compare.store")}</td>
                {cols.map(({ item, d }) => (
                  <td key={item.id} className="border-b border-border/60 p-2 text-fk-text">{d?.retailer?.businessName ?? item.retailerName ?? "—"}</td>
                ))}
              </tr>
              <tr>
                <td className="border-b border-border/60 p-2 font-bold text-fk-muted">{t("compare.fits")}</td>
                {cols.map(({ item, d }) => (
                  <td key={item.id} className="border-b border-border/60 p-2">
                    {d?.vehicles?.length ? (
                      <div className="flex flex-wrap gap-1">
                        {d.vehicles.slice(0, 4).map((v) => (
                          <span key={v.id} className="rounded-sm bg-fk-green/10 px-1 py-0.5 text-[10px] font-semibold text-fk-green">
                            {v.brand} {v.model}
                          </span>
                        ))}
                        {d.vehicles.length > 4 && <span className="text-[10px] text-fk-muted">+{d.vehicles.length - 4}</span>}
                      </div>
                    ) : (
                      <span className="text-fk-muted">—</span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="border-b border-border/60 p-2 font-bold text-fk-muted">{t("compare.stock")}</td>
                {cols.map(({ item, d }) => {
                  const st = d?.stock ?? item.stock;
                  return (
                    <td key={item.id} className="border-b border-border/60 p-2">
                      {st <= 0 ? (
                        <span className="font-bold text-red-600">{t("product.outOfStock")}</span>
                      ) : st < 5 ? (
                        <span className="inline-flex items-center gap-1 font-bold text-red-600"><Package className="h-3 w-3" /> {t("product.lowStock", { n: st })}</span>
                      ) : (
                        <span className="font-bold text-fk-green">{t("compare.inStock")}</span>
                      )}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="p-2" />
                {cols.map(({ item, d }) => (
                  <td key={item.id} className="p-2">
                    {d && (
                      <Button
                        className="h-9 w-full gap-1 bg-fk-yellow font-bold text-fk-text hover:bg-fk-yellow/90"
                        disabled={busy === item.id || !d || d.stock <= 0}
                        onClick={() => addToCart(d)}
                      >
                        <ShoppingCart className="h-3.5 w-3.5" /> {t("compare.addToCart")}
                      </Button>
                    )}
                    {!d && <Skeleton className="h-9 w-full" />}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-3 flex items-center gap-1 text-[11px] text-fk-muted">
        <BadgeCheck className="h-3 w-3 text-fk-blue" aria-hidden /> {t("product.assured")}
      </p>
    </div>
  );
}
