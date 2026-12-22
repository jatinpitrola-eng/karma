"use client";
import { Heart } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useWishlist, type WishItem } from "@/lib/wishlist";
import { cn } from "@/lib/utils";

// Wishlist heart — works inside product cards (Link) and on the PDP.
export function WishlistHeart({ product, floating = false }: { product: Omit<WishItem, "addedAt">; floating?: boolean }) {
  const { t } = useI18n();
  const saved = useWishlist((s) => s.items.some((i) => i.id === product.id));
  const toggle = useWishlist((s) => s.toggle);

  const onClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const nowSaved = toggle(product);
    import("sonner").then(({ toast }) => toast.success(nowSaved ? t("wishlist.added") : t("wishlist.removed"), { duration: 1500 }));
  };

  return (
    <button
      onClick={onClick}
      aria-label={saved ? t("wishlist.removed") : t("wishlist.added")}
      aria-pressed={saved}
      className={cn(
        "grid place-items-center rounded-full transition-transform active:scale-90",
        floating
          ? "h-9 w-9 bg-white/85 shadow-fk"
          : "h-7 w-7 bg-white/70",
      )}
    >
      <Heart className={cn("h-4 w-4", saved ? "fill-red-600 text-red-600" : "text-fk-muted")} />
    </button>
  );
}
