"use client";
import { useCallback, useEffect, useState } from "react";
import { Star, BadgeCheck } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useSession } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export type ReviewStats = {
  avg: number;
  count: number;
  dist?: Record<string, number>;
};
export type ReviewItem = { id: string; name: string; rating: number; comment: string; createdAt: string };

function Stars({ n, className = "h-3 w-3" }: { n: number; className?: string }) {
  return (
    <span className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={cn(className, i <= n ? "fill-[#C9A227] text-[#C9A227]" : "text-muted-foreground/40")} aria-hidden />
      ))}
    </span>
  );
}

// Real ratings & reviews section for the product page.
export function ProductReviews({ productId, onStats }: { productId: string; onStats?: (s: ReviewStats) => void }) {
  const { t } = useI18n();
  const me = useSession((s) => s.me);
  const [stats, setStats] = useState<ReviewStats | null>(null);
  const [reviews, setReviews] = useState<ReviewItem[] | null>(null);
  const [dlgOpen, setDlgOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [name, setName] = useState("");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const applyStats = useCallback(
    (s: ReviewStats) => {
      setStats(s);
      onStats?.(s);
    },
    [onStats],
  );

  const load = useCallback(() => {
    fetch(`/api/products/${productId}/reviews`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setReviews(d.reviews ?? []);
        if (d.stats) applyStats(d.stats);
      })
      .catch(() => setReviews([]));
  }, [productId, applyStats]);

  useEffect(() => {
    load();
  }, [load]);

  const post = async () => {
    setErr("");
    setBusy(true);
    try {
      const res = await fetch(`/api/products/${productId}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, name: me ? "" : name, comment }),
      });
      const d = await res.json();
      if (res.ok && d.ok) {
        import("sonner").then(({ toast }) => toast.success(t("review.thanks")));
        setDlgOpen(false);
        setComment("");
        setRating(5);
        if (d.stats && stats) applyStats({ ...stats, avg: d.stats.avg, count: d.stats.count });
        load();
      } else if (d.error === "NAME_REQUIRED") setErr(t("review.noName"));
      else if (d.error === "COMMENT_TOO_SHORT") setErr(t("review.short"));
      else setErr(t("common.error"));
    } finally {
      setBusy(false);
    }
  };

  const avg = stats?.avg ?? 0;
  const count = stats?.count ?? 0;
  const dist = stats?.dist ?? {};

  return (
    <section className="rounded-md bg-card p-4 shadow-fk">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-fk-text">{t("product.ratingsReviews")}</h2>
        <Dialog open={dlgOpen} onOpenChange={(v) => { setDlgOpen(v); setErr(""); }}>
          <DialogTrigger asChild>
            <Button variant="outline" className="h-8 rounded-full px-3 text-xs font-bold text-fk-blue hover:bg-accent">
              {t("review.write")}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-sm rounded-2xl">
            <DialogHeader>
              <DialogTitle>{t("review.write")}</DialogTitle>
              <DialogDescription>{t("review.rate")}</DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="flex gap-1.5">
                {[1, 2, 3, 4, 5].map((i) => (
                  <button key={i} onClick={() => setRating(i)} aria-label={`${i}★`}>
                    <Star className={cn("h-7 w-7", i <= rating ? "fill-[#C9A227] text-[#C9A227]" : "text-muted-foreground/40")} />
                  </button>
                ))}
              </div>
              {!me && (
                <Input value={name} onChange={(e) => setName(e.target.value.slice(0, 40))} placeholder={t("review.name")} aria-label={t("review.name")} />
              )}
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value.slice(0, 600))}
                placeholder={t("review.commentPh")}
                rows={3}
                aria-label={t("review.comment")}
                className="w-full rounded-md border border-border bg-fk-bg p-2.5 text-sm text-fk-text outline-none focus:ring-2 focus:ring-fk-blue/40"
              />
              {err && <p className="text-xs font-semibold text-red-600">{err}</p>}
              <Button className="h-10 w-full font-bold" disabled={busy} onClick={post}>
                {t("review.post")}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="mt-2.5 flex items-center gap-5">
        <div className="text-center">
          <p className="flex items-center gap-1 text-3xl font-bold text-fk-text">
            {count ? avg.toFixed(1) : "—"} <Star className="h-5 w-5 fill-fk-green text-fk-green" aria-hidden />
          </p>
          <p className="text-[11px] text-fk-muted">{t("review.basedOn", { n: count })}</p>
        </div>
        <div className="flex-1 space-y-1">
          {[5, 4, 3, 2, 1].map((star) => {
            const n = count ? dist[String(star)] ?? 0 : 0;
            const pct = count ? Math.round((n / count) * 100) : 0;
            return (
              <div key={star} className="flex items-center gap-2">
                <span className="w-4 text-right text-[10px] text-fk-muted">{star}★</span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-fk-bg">
                  <span className="block h-full rounded-full bg-fk-green" style={{ width: `${pct}%` }} />
                </span>
                <span className="w-8 text-[10px] text-fk-muted">{pct}%</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-3 space-y-2.5 border-t pt-3">
        {reviews === null ? (
          <p className="py-4 text-center text-xs text-fk-muted">{t("common.loading")}</p>
        ) : reviews.length === 0 ? (
          <p className="py-4 text-center text-xs text-fk-muted">{t("review.empty")}</p>
        ) : (
          reviews.slice(0, 6).map((r) => (
            <div key={r.id} className="rounded-sm border border-border/70 p-2.5">
              <Stars n={r.rating} />
              <p className="mt-1.5 text-[13px] leading-snug text-fk-text">{r.comment}</p>
              <p className="mt-1 text-[11px] text-fk-muted">
                {r.name} · {new Date(r.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} ·{" "}
                <span className="inline-flex items-center gap-0.5 text-fk-green">
                  <BadgeCheck className="h-3 w-3" />
                  {t("product.assured")}
                </span>
              </p>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
