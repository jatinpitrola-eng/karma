"use client";
import { create } from "zustand";

// ---------- Compare (localStorage-backed, guests welcome, max 4) ----------
export type CompareItem = {
  id: string;
  slug: string;
  name: string;
  price: number;
  mrp: number;
  stock: number;
  images: string;
  retailerName?: string | null;
  addedAt: number;
};

type CompareState = {
  items: CompareItem[];
  hydrated: boolean;
  has: (id: string) => boolean;
  toggle: (item: Omit<CompareItem, "addedAt">) => "added" | "removed" | "full";
  remove: (id: string) => void;
  clear: () => void;
  hydrate: () => void;
};

const KEY = "pk_compare";
const MAX = 4;

function persist(items: CompareItem[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items.slice(0, MAX)));
  } catch {}
}

export const useCompare = create<CompareState>((set, get) => ({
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
      return "removed";
    }
    if (items.length >= MAX) return "full";
    items.unshift({ ...item, addedAt: Date.now() });
    persist(items);
    set({ items });
    return "added";
  },
  remove: (id) => {
    const items = get().items.filter((i) => i.id !== id);
    persist(items);
    set({ items });
  },
  clear: () => {
    persist([]);
    set({ items: [] });
  },
  hydrate: () => {
    try {
      const raw = localStorage.getItem(KEY);
      const arr = raw ? JSON.parse(raw) : [];
      if (Array.isArray(arr)) set({ items: arr.filter((i) => i && i.id), hydrated: true });
      else set({ hydrated: true });
    } catch {
      set({ hydrated: true });
    }
  },
}));
