"use client";
import Link from "next/link";
import { Zap } from "lucide-react";
import { useI18n } from "@/lib/i18n";

// Full-width KARMA brand highlight band — medallion + gold wordmark + motto.
export function BrandBand() {
  const { t } = useI18n();
  return (
    <section aria-label="KARMA brand" className="karma-band relative overflow-hidden rounded-lg">
      <div className="relative flex items-center gap-3.5 px-4 py-4 sm:gap-5 sm:px-6 sm:py-5">
        <span className="relative grid h-16 w-16 shrink-0 place-items-center sm:h-20 sm:w-20">
          <span className="absolute inset-0 rounded-full border-2 border-dashed border-[#E8C860]/60 karma-ring" aria-hidden />
          <span className="absolute inset-1 rounded-full ring-1 ring-[#C9A227]/70" aria-hidden />
          <span className="grid h-13 w-13 place-items-center overflow-hidden rounded-full bg-black/40 shadow-lg" style={{ height: 52, width: 52 }}>
            <img src="/images/karma-medal.png" alt="KARMA medallion" className="h-full w-full rounded-full object-cover karma-medal" draggable={false} />
          </span>
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="karma-gold-text text-2xl font-black italic tracking-wide sm:text-3xl">KARMA</h1>
          <p className="mt-0.5 truncate text-[11px] font-semibold text-white/85 sm:text-xs">{t("auth.sub")}</p>
          <p className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.28em] text-[#E8C860]/90 sm:text-[10px]">{t("brand.motto")}</p>
        </div>
        <div className="flex shrink-0 flex-col gap-1.5">
          <Link
            href="/categories"
            className="flex items-center gap-1 rounded-full bg-fk-yellow px-3 py-1.5 text-[11px] font-bold text-[#0E2148] shadow-md transition-transform active:scale-95 sm:text-xs"
          >
            <Zap className="h-3 w-3 fill-[#0E2148]" /> {t("brand.shopParts")}
          </Link>
          <button
            onClick={() => window.dispatchEvent(new CustomEvent("pk-support-open", { detail: { call: false } }))}
            className="rounded-full border border-[#E8C860]/60 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-[#F4D774] backdrop-blur transition-colors hover:bg-white/20 sm:text-xs"
          >
            {t("brand.aiHelp")}
          </button>
        </div>
      </div>
      <span className="karma-band-shine" aria-hidden />
    </section>
  );
}
