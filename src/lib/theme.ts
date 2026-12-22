"use client";
import { create } from "zustand";

// ---------- Dark mode (localStorage-backed, class on <html>) ----------
// Vercel-safe: no server state, hydrated client-side; layout.tsx adds a tiny
// pre-paint script that applies the saved class to avoid a light flash.
type ThemeState = {
  dark: boolean;
  hydrated: boolean;
  toggle: () => void;
  hydrate: () => void;
};

const KEY = "pk_theme";

function apply(dark: boolean) {
  try {
    document.documentElement.classList.toggle("dark", dark);
  } catch {}
}

export const useTheme = create<ThemeState>((set, get) => ({
  dark: false,
  hydrated: false,
  toggle: () => {
    const dark = !get().dark;
    try {
      localStorage.setItem(KEY, dark ? "dark" : "light");
    } catch {}
    apply(dark);
    set({ dark });
  },
  hydrate: () => {
    let dark = false;
    try {
      dark = localStorage.getItem(KEY) === "dark" || document.documentElement.classList.contains("dark");
    } catch {}
    apply(dark);
    set({ dark, hydrated: true });
  },
}));
