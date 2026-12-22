"use client";
import { create } from "zustand";

// ---------- Vehicle selector store (applies filter everywhere) ----------
export type VehicleSel = { id: string; key: string; type: string; brand: string; model: string } | null;

type VehicleState = {
  vehicle: VehicleSel;
  garage: VehicleSel[];
  hydrated: boolean;
  setVehicle: (v: VehicleSel) => void;
  saveToGarage: (v: NonNullable<VehicleSel>) => void;
  removeFromGarage: (id: string) => void;
  clear: () => void;
  hydrate: () => void;
};

const GARAGE_KEY = "pk_vehicle_garage";

function persistGarage(garage: VehicleSel[]) {
  try {
    localStorage.setItem(GARAGE_KEY, JSON.stringify(garage.slice(0, 6)));
  } catch {}
}

export const useVehicleStore = create<VehicleState>((set, get) => ({
  vehicle: null,
  garage: [],
  hydrated: false,
  setVehicle: (v) => {
    set({ vehicle: v });
    try {
      if (v) localStorage.setItem("pk_vehicle", JSON.stringify(v));
      else localStorage.removeItem("pk_vehicle");
    } catch {}
  },
  saveToGarage: (v) => {
    const garage = [v, ...get().garage.filter((g) => g.id !== v.id)].slice(0, 6);
    persistGarage(garage);
    set({ garage });
  },
  removeFromGarage: (id) => {
    const garage = get().garage.filter((g) => g.id !== id);
    persistGarage(garage);
    set({ garage });
    if (get().vehicle?.id === id) get().clear();
  },
  clear: () => {
    set({ vehicle: null });
    try {
      localStorage.removeItem("pk_vehicle");
    } catch {}
  },
  hydrate: () => {
    try {
      const raw = localStorage.getItem(GARAGE_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      set({ garage: Array.isArray(arr) ? arr.filter((g) => g && g.id) : [], hydrated: true });
    } catch {
      set({ hydrated: true });
    }
  },
}));

// Hydrate vehicle + garage from localStorage once on app start
export function hydrateVehicle() {
  try {
    const raw = localStorage.getItem("pk_vehicle");
    if (raw) {
      const v = JSON.parse(raw);
      if (v && v.id) useVehicleStore.getState().setVehicle(v);
    }
  } catch {}
  useVehicleStore.getState().hydrate();
}

// ---------- Lightweight session store (hydrated from /api/auth/me) ----------
export type Me = {
  id: string;
  phone: string;
  name: string | null;
  role: string;
  retailer?: {
    id: string;
    businessName: string;
    ownerName: string;
    phone: string;
    city: string;
    categorySlugs: string;
    status: string;
  } | null;
} | null;

type SessionState = {
  me: Me;
  loading: boolean;
  cartCount: number;
  setMe: (m: Me) => void;
  setCartCount: (n: number) => void;
  refresh: () => Promise<void>;
};

export const useSession = create<SessionState>((set) => ({
  me: null,
  loading: true,
  cartCount: 0,
  setMe: (m) => set({ me: m, loading: false }),
  setCartCount: (n) => set({ cartCount: n }),
  refresh: async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      const data = await res.json();
      set({
        me: data.user ? { ...data.user, retailer: data.retailer ?? null } : null,
        cartCount: data.cartCount ?? 0,
        loading: false,
      });
    } catch {
      set({ loading: false });
    }
  },
}));
