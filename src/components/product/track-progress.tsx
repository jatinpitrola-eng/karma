"use client";
import { useI18n } from "@/lib/i18n";

// Compact horizontal 5-step progress bar for the delivery flow.
export function TrackProgress({ status }: { status: string }) {
  const { t } = useI18n();
  const FLOW = ["PLACED", "CONFIRMED", "PACKED", "SHIPPED", "DELIVERED"];
  const cur = FLOW.indexOf(status);
  if (status === "CANCELLED") return null;
  return (
    <div className="flex items-center">
      {FLOW.map((s, i) => (
        <div key={s} className={`flex items-center ${i < FLOW.length - 1 ? "flex-1" : ""}`}>
          <div className="flex flex-col items-center gap-1">
            <span
              className={`grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold ${
                i <= cur ? "bg-fk-green text-white" : "bg-muted text-muted-foreground"
              }`}
            >
              {i <= cur ? "✓" : i + 1}
            </span>
            <span className={`w-14 text-center text-[8.5px] leading-tight ${i <= cur ? "font-bold text-fk-text" : "text-fk-muted"}`}>
              {t(`orders.status.${s}`)}
            </span>
          </div>
          {i < FLOW.length - 1 && <span className={`mx-0.5 mb-4 h-0.5 flex-1 ${i < cur ? "bg-fk-green" : "bg-muted"}`} aria-hidden />}
        </div>
      ))}
    </div>
  );
}
