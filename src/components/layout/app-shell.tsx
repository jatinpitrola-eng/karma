"use client";
import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { AppHeader } from "./app-header";
import { BottomNav } from "./bottom-nav";
import { InstallPrompt } from "@/components/pwa/install-prompt";
import { SupportWidget } from "@/components/support/support-widget";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-3 pb-24 pt-3">{children}</main>

      <footer className="bg-footer mt-2 border-t pb-24">
        <div className="mx-auto w-full max-w-5xl px-4 py-6">
          {/* brand block — medallion highlighted */}
          <div className="flex items-center gap-3.5 border-b border-white/10 pb-4">
            <span className="relative grid h-14 w-14 shrink-0 place-items-center">
              <span className="absolute inset-0 rounded-full border border-dashed border-[#E8C860]/50 karma-ring" aria-hidden />
              <span className="grid h-11 w-11 place-items-center overflow-hidden rounded-full bg-[#0E2148] ring-1 ring-[#C9A227]/80">
                <img src="/images/karma-medal-192.png" alt="KARMA" className="h-10 w-10 rounded-full object-cover karma-medal" draggable={false} />
              </span>
            </span>
            <div className="min-w-0">
              <p className="karma-gold-text text-xl font-black italic tracking-wide">KARMA</p>
              <p className="truncate text-[11px] text-white/75">{t("auth.sub")}</p>
              <p className="text-[9px] font-bold uppercase tracking-[0.25em] text-[#E8C860]/90">{t("brand.motto")}</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
            <Link href="/seller/signup" className="font-semibold text-fk-blue hover:text-fk-blue-dark hover:underline">
              {t("seller.becomeSeller")}
            </Link>
            <Link href="/support" className="text-fk-muted hover:text-fk-blue hover:underline">{t("account.help")}</Link>
            <Link href="/support" className="text-fk-muted hover:text-fk-blue hover:underline">{t("account.about")}</Link>
            <Link href="/track" className="text-fk-muted hover:text-fk-blue hover:underline">{t("track.title")}</Link>
            <Link href="/wishlist" className="text-fk-muted hover:text-fk-blue hover:underline">{t("wishlist.title")}</Link>
            <span className="ml-auto text-fk-muted">© 2026 KARMA — {t("auth.sub")}</span>
          </div>
        </div>
      </footer>

      <BottomNav />
      <SupportWidget />
      <InstallPrompt />
    </div>
  );
}
