"use client";
import { create } from "zustand";

// ---------- Price-drop alerts (localStorage watchlist, max 10) ----------
// Watched at the price seen when added; PriceAlertWatcher (providers) re-checks
// prices on app start and toasts when any watched part gets cheaper.
export type PriceAlert = {
  id: string;
  slug: string;
  name: string;
  price: number; // last seen price
  images: string;
  addedAt: number;
};

type PriceAlertState = {
  items: PriceAlert[];
  hydrated: boolean;
  has: (id: string) => boolean;
  toggle: (item: Omit<PriceAlert, "addedAt">) => boolean; // true if now watched
  remove: (id: string) => void;
  applyDrop: (id: string, newPrice: number) => boolean; // true if a drop was found
  hydrate: () => void;
};

const KEY = "pk_price_alerts";

function persist(items: PriceAlert[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items.slice(0, 10)));
  } catch {}
}

export const usePriceAlerts = create<PriceAlertState>((set, get) => ({
  items: [],
  hydrated: false,
  has: (id) => get().items.some((i) => i.id === id),
  toggle: (item) => {
    const items = [...get().items];
    const idx = items.findIndex((i) => i.id === item.id);
    if (idx >= 0) {
      items.splice(idx, 1);
      persist(items);
      set({ items });
      return false;
    }
    items.unshift({ ...item, addedAt: Date.now() });
    persist(items);
    set({ items });
    return true;
  },
  remove: (id) => {
    const items = get().items.filter((i) => i.id !== id);
    persist(items);
    set({ items });
  },
  applyDrop: (id, newPrice) => {
    const items = get().items.map((i) => {
      if (i.id !== id) return i;
      const dropped = newPrice < i.price;
      return dropped ? { ...i, price: newPrice } : i;
    });
    const before = get().items.find((i) => i.id === id)?.price ?? 0;
    const after = items.find((i) => i.id === id)?.price ?? 0;
    persist(items);
    set({ items });
    return after < before;
  },
  hydrate: () => {
    try {
      const raw = localStorage.getItem(KEY);
      const arr = raw ? JSON.parse(raw) : [];
      set({ items: Array.isArray(arr) ? arr.filter((i) => i && i.id) : [], hydrated: true });
    } catch {
      set({ hydrated: true });
    }
  },
}));
