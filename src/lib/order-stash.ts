// Serverless-safe order stash.
// On Vercel each lambda instance boots with its own copy of the SQLite
// snapshot (/tmp), so an order written on one instance can 404 on the
// next one. Orders placed in the browser are mirrored into localStorage
// ("karma:order:<id>") so detail / list / pay / track / invoice keep
// working even when the DB row is out of reach.

export type StashEvent = { id: string; status: string; createdAt: string; note?: string };
export type StashItem = { id: string; productId?: string | null; name: string; image: string; price: number; qty: number; mrp?: number; storeName?: string | null };
export type StashAddress = { name: string; phone: string; pincode: string; line: string; city: string; state?: string };
export type StashOrder = {
  id: string;
  code: string;
  userId?: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  paymentRef?: string | null;
  itemsTotal?: number;
  deliveryFee?: number;
  discount?: number;
  couponCode?: string | null;
  coinsUsed?: number;
  coinsEarned?: number;
  total?: number;
  createdAt: string;
  addressJson?: string;
  address?: StashAddress | null;
  items: StashItem[];
  events: StashEvent[];
};

const KEY = (id: string) => `karma:order:${id}`;
const PREFIX = "karma:order:";
const MAX = 8;

function safeParse<T>(raw: string | null): T | null {
  try {
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

// Stored envelope shape: { order: StashOrder } (matches the pre-existing
// karma:order:* entries written by the checkout/orders pages).
function unwrap<T>(v: { order?: T } | T | null): T | null {
  if (!v || typeof v !== "object") return null;
  return (v as { order?: T }).order ?? (v as T);
}

export function readStash(id: string): StashOrder | null {
  if (typeof window === "undefined") return null;
  return unwrap<StashOrder>(safeParse(localStorage.getItem(KEY(id))));
}

export function allStashes(): StashOrder[] {
  if (typeof window === "undefined") return [];
  const out: StashOrder[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k?.startsWith(PREFIX)) continue;
      const v = unwrap<StashOrder>(safeParse(localStorage.getItem(k)));
      if (v?.id) out.push(v);
    }
  } catch {
    /* ignore */
  }
  return out.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

function trimToLimit() {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(PREFIX)) keys.push(k);
    }
    // oldest first by stored createdAt
    const rows = keys
      .map((k) => ({ k, v: unwrap<StashOrder>(safeParse(localStorage.getItem(k))) }))
      .sort((a, b) => ((a.v?.createdAt ?? "") < (b.v?.createdAt ?? "") ? -1 : 1));
    while (rows.length >= MAX) {
      const oldest = rows.shift()!;
      localStorage.removeItem(oldest.k);
    }
  } catch {
    /* ignore */
  }
}

export function writeStash(order: StashOrder) {
  if (typeof window === "undefined" || !order?.id) return;
  trimToLimit();
  try {
    localStorage.setItem(KEY(order.id), JSON.stringify({ order }));
  } catch {
    /* storage full/unavailable — non-critical */
  }
}

// Fetch the fresh server copy into the stash; if the API can't serve it
// (fresh instance without the row), keep a client-built fallback instead.
export async function stashFromApi(orderId: string, fallback?: StashOrder) {
  try {
    const r = await fetch(`/api/orders/${orderId}`, { cache: "no-store" });
    if (r.ok) {
      const d = await r.json();
      if (d?.order) {
        writeStash(d.order);
        return;
      }
    }
  } catch {
    /* fall through to the local copy */
  }
  if (fallback) writeStash(fallback);
}

export function markStashPaid(id: string, ref: string) {
  const o = readStash(id);
  if (!o) return;
  writeStash({ ...o, paymentStatus: "PAID", paymentRef: ref });
}

export function findStashByCode(code: string): StashOrder | null {
  const q = code.trim().toUpperCase();
  return allStashes().find((o) => o.code?.toUpperCase() === q) ?? null;
}

// Client-built order used when the API copy is unreachable (fresh instance).
export function buildMinimalOrder(input: {
  id: string;
  code: string;
  userId: string;
  paymentMethod: string;
  address: StashAddress | null;
  items: StashItem[];
  itemsTotal: number;
  deliveryFee: number;
  discount: number;
  freeShip?: boolean;
  couponCode?: string | null;
  coinsUsed: number;
  now?: string;
}): StashOrder {
  const now = input.now ?? new Date().toISOString();
  const deliveryFee = input.freeShip ? 0 : input.deliveryFee;
  const total = Math.max(1, input.itemsTotal + deliveryFee - input.discount - input.coinsUsed);
  return {
    id: input.id,
    code: input.code,
    userId: input.userId,
    status: "PLACED",
    paymentMethod: input.paymentMethod,
    paymentStatus: "PENDING",
    paymentRef: null,
    itemsTotal: input.itemsTotal,
    deliveryFee,
    discount: input.discount,
    couponCode: input.couponCode ?? null,
    coinsUsed: input.coinsUsed,
    coinsEarned: Math.floor(total / 50),
    total,
    createdAt: now,
    addressJson: input.address ? JSON.stringify(input.address) : "null",
    address: input.address,
    items: input.items,
    events: [{ id: `${input.id}-e1`, status: "PLACED", createdAt: now, note: "Order placed successfully" }],
  };
}

// Client-side twin of src/lib/tracking.ts helpers (that file imports the db,
// so it can't be bundled into client pages).
export const STASH_COURIER = {
  name: "KARMA Express",
  partner: "with Delhivery Surface",
  trackingIdFor: (code: string) => `KX${code.replace(/[^0-9]/g, "")}`,
};

export function stashEtaDate(placedAt: string): string {
  const d = new Date(placedAt);
  d.setDate(d.getDate() + 3);
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}
