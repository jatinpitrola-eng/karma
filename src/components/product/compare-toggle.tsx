"use client";
import { ArrowLeftRight } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useCompare, type CompareItem } from "@/lib/compare";
import { cn } from "@/lib/utils";

// Compare toggle — works inside product cards (Link) and on the PDP.
export function CompareToggle({ product, floating = false }: { product: Omit<CompareItem, "addedAt">; floating?: boolean }) {
  const { t } = useI18n();
  const added = useCompare((s) => s.items.some((i) => i.id === product.id));
  const toggle = useCompare((s) => s.toggle);

  const onClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const res = toggle(product);
    import("sonner").then(({ toast }) => {
      if (res === "added") toast.success(t("compare.added", { n: useCompare.getState().items.length }), { duration: 1500 });
      else if (res === "removed") toast.success(t("compare.removed"), { duration: 1500 });
      else toast.error(t("compare.full"), { duration: 2000 });
    });
  };

  return (
    <button
      onClick={onClick}
      aria-label={t("compare.toggle")}
      aria-pressed={added}
      className={cn(
        "grid place-items-center rounded-full transition-transform active:scale-90",
        floating
          ? "h-9 w-9 bg-white/85 shadow-fk"
          : "h-7 w-7 bg-white/70",
        added && "ring-2 ring-fk-blue",
      )}
    >
      <ArrowLeftRight className={cn("h-4 w-4", added ? "text-fk-blue" : "text-fk-muted")} />
    </button>
  );
}
