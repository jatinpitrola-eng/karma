"use client";
import { useEffect } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useWishlist } from "@/lib/wishlist";
import { ProductCard } from "@/components/product/product-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export default function WishlistPage() {
  const { t } = useI18n();
  const items = useWishlist((s) => s.items);
  const hydrated = useWishlist((s) => s.hydrated);
  const hydrate = useWishlist((s) => s.hydrate);

  useEffect(() => {
    if (!hydrated) hydrate();
  }, [hydrated, hydrate]);

  if (!hydrated) return <Skeleton className="h-72 rounded-xl" />;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 px-1">
        <Heart className="h-5 w-5 fill-red-600 text-red-600" />
        <h1 className="text-base font-bold text-fk-text">{t("wishlist.title")}</h1>
        <span className="ml-auto text-xs font-semibold text-fk-muted">{items.length}</span>
      </div>

      {items.length === 0 ? (
        <div className="grid place-items-center rounded-md bg-card py-16 text-center shadow-fk">
          <Heart className="h-10 w-10 text-muted-foreground/40" />
          <p className="mt-3 text-sm font-semibold text-fk-text">{t("wishlist.empty")}</p>
          <p className="mt-1 text-xs text-fk-muted">{t("wishlist.emptySub")}</p>
          <Link href="/categories">
            <Button className="mt-4 h-10 font-bold">{t("wishlist.start")}</Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {items.map((p) => (
            <ProductCard key={p.id} p={p} />
          ))}
        </div>
      )}
    </div>
  );
}
