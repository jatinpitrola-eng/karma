"use client";
import { useState } from "react";
import Link from "next/link";
import { ChevronDown, MessageCircle, Volume2, PhoneCall, ShieldCheck, Truck, RotateCcw, Store } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const FAQS = [
  { icon: ShieldCheck, q: "support.faq1Q", a: "support.faq1A" },
  { icon: Truck, q: "support.faq2Q", a: "support.faq2A" },
  { icon: RotateCcw, q: "support.faq3Q", a: "support.faq3A" },
  { icon: Volume2, q: "support.faq4Q", a: "support.faq4A" },
  { icon: Store, q: "support.faq5Q", a: "support.faq5A" },
  { icon: PhoneCall, q: "support.faq6Q", a: "support.faq6A" },
] as const;

export default function SupportPage() {
  const { t } = useI18n();
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {/* brand hero */}
      <section className="karma-band relative overflow-hidden rounded-lg px-5 py-6 text-center">
        <span className="relative mx-auto grid h-20 w-20 place-items-center">
          <span className="absolute inset-0 rounded-full border-2 border-dashed border-[#E8C860]/60 karma-ring" aria-hidden />
          <span className="grid h-16 w-16 place-items-center overflow-hidden rounded-full bg-black/40 shadow-xl ring-1 ring-[#C9A227]/70">
            <img src="/images/karma-medal.png" alt="KARMA" className="h-16 w-16 rounded-full object-cover karma-medal" draggable={false} />
          </span>
        </span>
        <h1 className="karma-gold-text mt-3 text-2xl font-black italic tracking-wide">KARMA</h1>
        <p className="mt-1 text-sm font-bold text-white">{t("support.title")}</p>
        <p className="mt-0.5 text-xs text-white/80">{t("support.sub")}</p>
      </section>

      {/* AI actions */}
      <section className="grid grid-cols-2 gap-3">
        <button
          onClick={() => window.dispatchEvent(new CustomEvent("pk-support-open", { detail: { call: false } }))}
          className="flex flex-col items-center gap-2 rounded-lg bg-fk-blue px-4 py-4 text-white shadow-fk-lift transition-transform active:scale-[0.98]"
        >
          <MessageCircle className="h-6 w-6" />
          <span className="text-xs font-bold">{t("support.chatNow")}</span>
        </button>
        <button
          onClick={() => window.dispatchEvent(new CustomEvent("pk-support-open", { detail: { call: true } }))}
          className="flex flex-col items-center gap-2 rounded-lg bg-[#0E2148] px-4 py-4 text-[#F4D774] shadow-fk-lift ring-1 ring-[#C9A227]/60 transition-transform active:scale-[0.98]"
        >
          <Volume2 className="h-6 w-6" />
          <span className="text-xs font-bold">{t("support.callNow")}</span>
        </button>
      </section>

      {/* FAQ */}
      <section className="overflow-hidden rounded-md bg-card shadow-fk">
        <h2 className="border-b border-border px-4 py-3 text-sm font-bold text-fk-text">{t("support.faqTitle")}</h2>
        <div className="divide-y">
          {FAQS.map((f, i) => (
            <div key={f.q}>
              <button
                onClick={() => setOpenIdx(openIdx === i ? null : i)}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-muted/60"
                aria-expanded={openIdx === i}
              >
                <f.icon className="h-4.5 w-4.5 shrink-0 text-fk-blue" />
                <span className="flex-1 text-[13px] font-semibold text-fk-text">{t(f.q)}</span>
                <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", openIdx === i && "rotate-180")} />
              </button>
              {openIdx === i && <p className="px-4 pb-3.5 pl-12 text-[13px] leading-relaxed text-fk-muted">{t(f.a)}</p>}
            </div>
          ))}
        </div>
      </section>

      {/* contact strip */}
      <section className="rounded-md bg-card p-4 text-center shadow-fk">
        <p className="text-xs font-semibold text-fk-text">{t("support.always")}</p>
        <p className="mt-1 text-[11px] leading-relaxed text-fk-muted">{t("support.demoNote")}</p>
        <div className="mt-3 flex flex-wrap justify-center gap-2 text-[11px] font-semibold">
          <Link href="/track" className="rounded-full bg-accent px-3 py-1.5 text-fk-blue">{t("account.track")}</Link>
          <Link href="/orders" className="rounded-full bg-accent px-3 py-1.5 text-fk-blue">{t("account.myOrders")}</Link>
          <Link href="/seller/signup" className="rounded-full bg-accent px-3 py-1.5 text-fk-blue">{t("seller.becomeSeller")}</Link>
        </div>
      </section>
    </div>
  );
}
