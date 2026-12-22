"use client";
import { useEffect } from "react";
import { hydrateVehicle, useSession } from "@/lib/store";
import { useWishlist, useRecent } from "@/lib/wishlist";
import { useCompare } from "@/lib/compare";
import { useTheme } from "@/lib/theme";
import { usePriceAlerts } from "@/lib/price-alerts";
import { I18nProvider, useI18n } from "@/lib/i18n";
import { NotificationEngine } from "@/components/notifications/notification-engine";
import { Toaster } from "sonner";

function SessionBootstrap({ children }: { children: React.ReactNode }) {
  const refresh = useSession((s) => s.refresh);
  useEffect(() => {
    hydrateVehicle();
    useTheme.getState().hydrate();
    useWishlist.getState().hydrate();
    useCompare.getState().hydrate();
    useRecent.getState().hydrate();
    refresh();
    // register service worker
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, [refresh]);
  return <>{children}</>;
}

function OfflineWatcher({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const onOffline = () => {
      import("sonner").then(({ toast }) => toast.error("You are offline", { description: "The app shell is cached and will keep working." }));
    };
    const onOnline = () => {
      import("sonner").then(({ toast }) => toast.success("Back online"));
    };
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, []);
  return <>{children}</>;
}

// Checks watched prices once per app start; toasts when a watched part drops.
function PriceAlertWatcher() {
  const { t } = useI18n();
  useEffect(() => {
    const timer = setTimeout(async () => {
      const items = usePriceAlerts.getState().items;
      for (const it of items) {
        try {
          const res = await fetch(`/api/products/${it.slug}`, { cache: "no-store" });
          if (!res.ok) continue;
          const d = await res.json();
          const price = d?.product?.price;
          if (typeof price === "number" && usePriceAlerts.getState().applyDrop(it.id, price)) {
            const { toast } = await import("sonner");
            toast.success(t("product.priceDropped", { name: it.name, n: `₹${price.toLocaleString("en-IN")}` }), { duration: 5000 });
          }
        } catch {}
      }
    }, 4000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider>
      <SessionBootstrap>
        <NotificationEngine>
          <OfflineWatcher>
            {children}
            <PriceAlertWatcher />
          </OfflineWatcher>
        </NotificationEngine>
        <Toaster position="top-center" closeButton />
      </SessionBootstrap>
    </I18nProvider>
  );
}
