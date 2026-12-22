"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Minus, ShoppingCart, Search, Zap } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { formatINR, parseImages } from "@/lib/format";
import { useSession } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PartImg } from "@/components/product/part-img";

// Quick Order — bulk ordering for garages: search parts, set qty, add all to cart at once.
type Suggestion = { id: string; slug: string; name: string; price: number; images: string };
type Row = Suggestion & { qty: number };

export default function QuickOrderPage() {
  const { t } = useI18n();
  const router = useRouter();
  const me = useSession((s) => s.me);
  const refresh = useSession((s) => s.refresh);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Suggestion[] | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (q.trim().length < 2) {
      setResults(null);
      return;
    }
    const timer = setTimeout(() => {
      fetch(`/api/products/suggest?q=${encodeURIComponent(q.trim())}`)
        .then((r) => r.json())
        .then((d) => setResults(d.suggestions ?? []))
        .catch(() => setResults([]));
    }, 200);
    return () => clearTimeout(timer);
  }, [q]);

  const addRow = useCallback((s: Suggestion) => {
    setRows((r) => {
      const found = r.find((x) => x.id === s.id);
      if (found) return r.map((x) => (x.id === s.id ? { ...x, qty: x.qty + 1 } : x));
      return [...r, { ...s, qty: 1 }];
    });
    setQ("");
    setResults(null);
    import("sonner").then(({ toast }) => toast.success(t("quickorder.added", { name: s.name }), { duration: 1300 }));
  }, [t]);

  const setQty = (id: string, qty: number) =>
    setRows((r) => (qty <= 0 ? r.filter((x) => x.id !== id) : r.map((x) => (x.id === id ? { ...x, qty } : x))));

  const total = rows.reduce((s, x) => s + x.price * x.qty, 0);

  const addAll = async () => {
    if (rows.length === 0) return;
    if (!me) {
      router.push("/auth/login?next=/quick-order");
      return;
    }
    setAdding(true);
    let ok = 0;
    try {
      for (const x of rows) {
        try {
          const res = await fetch("/api/cart", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ productId: x.id, qty: x.qty }),
          });
          if (res.ok) ok += 1;
        } catch {}
      }
      const { toast } = await import("sonner");
      toast.success(t("quickorder.allAdded", { ok, n: rows.length }));
      if (ok > 0) {
        refresh();
        router.push("/cart");
      }
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-3 pb-24 pt-3">
      <div className="mb-3 flex items-center gap-2">
        <Link href="/" aria-label={t("common.back")} className="grid h-9 w-9 place-items-center rounded-full hover:bg-muted">
          <ArrowLeft className="h-5 w-5 text-fk-text" />
        </Link>
        <h1 className="flex items-center gap-1.5 text-lg font-extrabold text-fk-text">
          <Zap className="h-5 w-5 fill-fk-yellow text-fk-yellow" aria-hidden /> {t("quickorder.title")}
        </h1>
      </div>
      <p className="mb-3 px-1 text-xs text-fk-muted">{t("quickorder.sub")}</p>

      {/* search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fk-muted" aria-hidden />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("quickorder.placeholder")}
          className="h-11 pl-9"
        />
        {results !== null && (
          <div className="absolute inset-x-0 top-12 z-20 overflow-hidden rounded-md border border-border bg-popover shadow-fk-lift">
            {results.length === 0 ? (
              <p className="p-3 text-xs text-fk-muted">{t("cat.noResults")}</p>
            ) : (
              results.slice(0, 6).map((s) => {
                const img = parseImages(s.images)[0];
                return (
                  <button key={s.id} onClick={() => addRow(s)} className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-muted">
                    <PartImg src={img.url} alt={s.name} className="h-9 w-9 rounded object-cover" />
                    <span className="min-w-0 flex-1 truncate text-sm text-fk-text">{s.name}</span>
                    <span className="text-xs font-bold text-fk-text">{formatINR(s.price)}</span>
                    <Plus className="h-4 w-4 text-fk-blue" aria-hidden />
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* rows */}
      {rows.length === 0 ? (
        <div className="mt-4 grid place-items-center rounded-md bg-card py-12 text-center shadow-fk">
          <ShoppingCart className="mb-2 h-8 w-8 text-fk-muted/40" />
          <p className="text-sm font-semibold text-fk-text">{t("quickorder.empty")}</p>
          <p className="mt-1 text-xs text-fk-muted">{t("quickorder.emptySub")}</p>
        </div>
      ) : (
        <div className="mt-4 divide-y divide-border overflow-hidden rounded-md bg-card shadow-fk">
          {rows.map((x) => {
            const img = parseImages(x.images)[0];
            return (
              <div key={x.id} className="flex items-center gap-3 p-3">
                <PartImg src={img.url} alt={x.name} className="h-12 w-12 shrink-0 rounded border border-border/60 object-cover" />
                <Link href={`/product/${x.slug}`} className="min-w-0 flex-1 truncate text-sm font-medium text-fk-text hover:text-fk-blue">
                  {x.name}
                </Link>
                <span className="text-sm font-bold text-fk-text">{formatINR(x.price * x.qty)}</span>
                <div className="flex items-center rounded border border-border">
                  <button onClick={() => setQty(x.id, x.qty - 1)} className="grid h-8 w-8 place-items-center text-fk-muted" aria-label={t("quickorder.dec")}>
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-8 text-center text-xs font-bold text-fk-text">{x.qty}</span>
                  <button onClick={() => setQty(x.id, x.qty + 1)} className="grid h-8 w-8 place-items-center text-fk-muted" aria-label={t("quickorder.inc")}>
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
          <div className="flex items-center justify-between p-3">
            <span className="text-sm font-bold text-fk-text">{t("quickorder.total")}</span>
            <span className="text-base font-extrabold text-fk-text">{formatINR(total)}</span>
          </div>
        </div>
      )}

      {rows.length > 0 && (
        <Button className="mt-3 h-11 w-full bg-fk-coral font-bold text-white hover:bg-fk-orange" disabled={adding} onClick={addAll}>
          <ShoppingCart className="mr-1.5 h-4 w-4" /> {t("quickorder.addAll", { n: rows.length })}
        </Button>
      )}
    </div>
  );
}
