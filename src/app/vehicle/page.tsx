"use client";
import { useEffect, useState } from "react";
import { Bike, BookmarkPlus, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useVehicleStore } from "@/lib/store";
import { VehicleSelector, VehicleChipBar } from "@/components/home/vehicle-selector";
import { PartImg } from "@/components/product/part-img";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

type Vehicle = { id: string; key: string; type: string; brand: string; model: string };

export default function VehiclePage() {
  const { t } = useI18n();
  const vehicle = useVehicleStore((s) => s.vehicle);
  const garage = useVehicleStore((s) => s.garage);
  const setVehicle = useVehicleStore((s) => s.setVehicle);
  const saveToGarage = useVehicleStore((s) => s.saveToGarage);
  const removeFromGarage = useVehicleStore((s) => s.removeFromGarage);
  const [vehicles, setVehicles] = useState<Vehicle[] | null>(null);

  useEffect(() => {
    fetch("/api/vehicles")
      .then((r) => r.json())
      .then((d) => setVehicles(d.vehicles ?? []))
      .catch(() => setVehicles([]));
  }, []);

  const inGarage = vehicle ? garage.some((g) => g.id === vehicle.id) : false;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 px-1">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-fk-blue text-white">
          <Bike className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h1 className="text-base font-bold text-fk-text">{t("nav.vehicle")}</h1>
          <p className="text-xs text-fk-muted">{t("vehicle.sheetTitle")}</p>
        </div>
      </div>

      <VehicleChipBar />

      {vehicle ? (
        <div className="flex items-center gap-3 rounded-md bg-green-50 p-4 shadow-fk">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-fk-green text-white">✓</span>
          <p className="text-sm font-bold text-fk-green">
            {t("product.perfectFit", { n: `${vehicle.brand} ${vehicle.model}` })}
          </p>
        </div>
      ) : null}

      {vehicles ? <VehicleSelector vehicles={vehicles} /> : <Skeleton className="h-[68px] rounded-md" />}

      {/* My Garage — multiple saved vehicles */}
      <div className="rounded-md bg-card p-4 shadow-fk">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-fk-text">{t("vehicle.garage")}</h2>
          {vehicle && !inGarage && (
            <Button variant="outline" size="sm" className="h-8 gap-1 text-xs font-bold" onClick={() => saveToGarage(vehicle)}>
              <BookmarkPlus className="h-3.5 w-3.5" /> {t("vehicle.saveCurrent")}
            </Button>
          )}
        </div>
        {garage.length === 0 ? (
          <p className="mt-2 text-xs text-fk-muted">{t("vehicle.garageEmpty")}</p>
        ) : (
          <div className="mt-2.5 flex flex-wrap gap-2">
            {garage.map((g) => {
              const active = vehicle?.id === g.id;
              return (
                <span
                  key={g.id}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold ${
                    active ? "border-fk-blue bg-accent text-fk-blue" : "border-border text-fk-text"
                  }`}
                >
                  <button onClick={() => setVehicle(g)}>{g.brand} {g.model}</button>
                  <button
                    aria-label={t("vehicle.remove")}
                    onClick={() => removeFromGarage(g.id)}
                    className="grid h-4 w-4 place-items-center rounded-full text-fk-muted hover:bg-muted"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              );
            })}
          </div>
        )}
        <p className="mt-2 text-[11px] text-fk-muted">{t("vehicle.garageHint")}</p>
      </div>

      <div className="overflow-hidden rounded-md bg-white shadow-fk">
        <PartImg
          src="https://images.unsplash.com/photo-1591637333184-19aa84b3e01f?q=80&w=600&auto=format&fit=crop"
          alt={t("nav.vehicle")}
          className="h-40 w-full object-cover"
        />
        <p className="px-4 py-3 text-xs text-fk-muted">{t("home.findFit")}</p>
      </div>
    </div>
  );
}
