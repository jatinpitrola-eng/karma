"use client";
import { useState } from "react";
import { Truck, PackageSearch, MapPin, Package } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge, OrderTimeline } from "@/components/product/status-badge";
import { TrackProgress } from "@/components/product/track-progress";
import { formatDate } from "@/lib/format";
import { findStashByCode, STASH_COURIER, stashEtaDate } from "@/lib/order-stash";

type TrackResult = {
  code: string;
  status: string;
  placedAt: string;
  eta: string;
  itemCount: number;
  city: string;
  courier: { name: string; partner: string; trackingId: string };
  events: { status: string; at: string }[];
};

export default function TrackPage() {
  const { t } = useI18n();
  const [code, setCode] = useState("");
  const [result, setResult] = useState<TrackResult | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [busy, setBusy] = useState(false);

  const track = async (c?: string) => {
    const q = (c ?? code).trim().toUpperCase();
    if (!q || busy) return;
    setBusy(true);
    setNotFound(false);
    setResult(null);
    const fromStash = () => {
      // Serverless-safe: a just-placed order may be invisible to /api/track
      // (fresh instance) — synthesise the same result from the local stash.
      const s = findStashByCode(q);
      if (!s) return false;
      setResult({
        code: s.code,
        status: s.status,
        placedAt: s.createdAt,
        eta: stashEtaDate(s.createdAt),
        itemCount: (s.items ?? []).reduce((n, i) => n + i.qty, 0),
        city: s.address?.city ?? "",
        courier: {
          name: STASH_COURIER.name,
          partner: STASH_COURIER.partner,
          trackingId: STASH_COURIER.trackingIdFor(s.code),
        },
        events: (s.events ?? []).map((e) => ({ status: e.status, at: e.createdAt })),
      });
      return true;
    };
    try {
      const res = await fetch(`/api/track?code=${encodeURIComponent(q)}`, { cache: "no-store" });
      const d = await res.json();
      if (d?.found) setResult(d.order);
      else if (!fromStash()) setNotFound(true);
    } catch {
      if (!fromStash()) setNotFound(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center gap-2 px-1">
        <Truck className="h-5 w-5 text-fk-blue" />
        <h1 className="text-base font-bold text-fk-text">{t("track.title")}</h1>
      </div>
      <p className="px-1 text-xs text-fk-muted">{t("track.sub")}</p>

      <div className="rounded-md bg-card p-4 shadow-fk">
        <div className="flex gap-2">
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === "Enter" && track()}
            placeholder={t("track.placeholder")}
            className="h-11 flex-1 font-mono text-sm"
            aria-label={t("track.placeholder")}
          />
          <Button className="h-11 px-5 font-bold" disabled={busy || !code.trim()} onClick={() => track()}>
            {t("track.btn")}
          </Button>
        </div>
        <button
          onClick={() => {
            setCode("ORD-2026-1001");
            track("ORD-2026-1001");
          }}
          className="mt-2.5 text-[11px] font-semibold text-fk-blue hover:underline"
        >
          {t("track.hint")}: ORD-2026-1001
        </button>
      </div>

      {notFound && (
        <div className="grid place-items-center rounded-md bg-card py-10 text-center shadow-fk">
          <PackageSearch className="h-8 w-8 text-muted-foreground/50" />
          <p className="mt-2 text-sm font-semibold text-fk-text">{t("track.notFound")}</p>
        </div>
      )}

      {result && (
        <div className="space-y-4">
          {/* courier card */}
          <div className="karma-band relative overflow-hidden rounded-md p-4">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-black/40 ring-1 ring-[#C9A227]/80">
                <img src="/images/karma-medal-192.png" alt="" className="h-9 w-9 rounded-full object-cover" draggable={false} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-white">{t("track.courier")}</p>
                <p className="text-[11px] text-white/70">{result.courier.partner}</p>
                <p className="mt-0.5 font-mono text-[11px] text-[#F4D774]">{t("track.trackingId")}: {result.courier.trackingId}</p>
              </div>
              <StatusBadge status={result.status} />
            </div>
          </div>

          {/* progress + ETA */}
          <div className="rounded-md bg-card p-4 shadow-fk">
            <TrackProgress status={result.status} />
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t pt-3 text-[11px] text-fk-muted">
              <span className="flex items-center gap-1">
                <Package className="h-3.5 w-3.5" /> {t("orders.orderNo")} <span className="font-mono font-bold text-fk-text">{result.code}</span>
              </span>
              <span>
                {result.status === "DELIVERED" ? t("track.deliveredOn") : t("track.eta")}: <span className="font-bold text-fk-text">{result.eta}</span>
              </span>
              {result.city && (
                <span className="flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {result.city}
                </span>
              )}
              <span className="ml-auto">{t("orders.placedOn")} {formatDate(result.placedAt)}</span>
            </div>
          </div>

          {/* timeline */}
          <div className="rounded-md bg-card p-4 shadow-fk">
            <h2 className="mb-3.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("orders.timeline")}</h2>
            <OrderTimeline
              events={result.events.map((e, i) => ({ id: String(i), status: e.status, createdAt: e.at }))}
              status={result.status}
            />
          </div>
        </div>
      )}
    </div>
  );
}
