"use client";
import { create } from "zustand";

// ---------- Wishlist (localStorage-backed, works for guests, Vercel-safe) ----------
export type WishItem = {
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

type WishState = {
  items: WishItem[];
  hydrated: boolean;
  has: (id: string) => boolean;
  toggle: (item: Omit<WishItem, "addedAt">) => boolean; // returns true if now saved
  remove: (id: string) => void;
  hydrate: () => void;
};

const KEY = "pk_wishlist";

function persist(items: WishItem[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items.slice(0, 50)));
  } catch {}
}

export const useWishlist = create<WishState>((set, get) => ({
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

// ---------- Recently viewed (localStorage-backed, max 10) ----------
export type RecentItem = {
  id: string;
  slug: string;
  name: string;
  price: number;
  mrp: number;
  stock: number;
  images: string;
  retailerName?: string | null;
  seenAt: number;
};

type RecentState = {
  items: RecentItem[];
  push: (item: Omit<RecentItem, "seenAt">) => void;
  hydrate: () => void;
};

const RKEY = "pk_recent";

export const useRecent = create<RecentState>((set, get) => ({
  items: [],
  push: (item) => {
    const rest = get().items.filter((i) => i.id !== item.id);
    const items = [{ ...item, seenAt: Date.now() }, ...rest].slice(0, 10);
    set({ items });
    try {
      localStorage.setItem(RKEY, JSON.stringify(items));
    } catch {}
  },
  hydrate: () => {
    try {
      const raw = localStorage.getItem(RKEY);
      const arr = raw ? JSON.parse(raw) : [];
      if (Array.isArray(arr)) set({ items: arr.filter((i) => i && i.id) });
    } catch {}
  },
}));
