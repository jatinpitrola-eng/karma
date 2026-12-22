// KARMA Express — server-side order tracking simulation + ETA/courier metadata.
// Orders auto-advance through the fulfillment flow as time passes so tracking
// feels live on every surface (demo behaviour, documented; manual retailer/admin
// status updates always win because we only ever advance forward).
import { db } from "@/lib/db";
import { notify } from "@/lib/notify";
import { ORDER_FLOW } from "@/lib/format";

export const COURIER = {
  name: "KARMA Express",
  partner: "with Delhivery Surface",
  trackingIdFor: (code: string) => `KX${code.replace(/[^0-9]/g, "")}`,
};

// Minutes after placement when each stage becomes "reached"
const STAGE_AFTER_MIN: Record<string, number> = {
  PLACED: 0,
  CONFIRMED: 2,
  PACKED: 10,
  SHIPPED: 30,
  DELIVERED: 6 * 60,
};

const STAGE_NOTIFY: Record<string, { title: (code: string) => string; body: string }> = {
  CONFIRMED: {
    title: (c) => `Order ${c} confirmed`,
    body: "The retailer has confirmed your order. You'll get another update once it's packed.",
  },
  PACKED: {
    title: (c) => `Order ${c} packed`,
    body: "Your parts are packed and ready for dispatch via KARMA Express.",
  },
  SHIPPED: {
    title: (c) => `Order ${c} shipped 🚚`,
    body: "Your order is on the way. Track it live from My Orders or the Track Order page.",
  },
  DELIVERED: {
    title: (c) => `Order ${c} delivered ✅`,
    body: "Your parts have been delivered. Rate them from the product page to help other buyers!",
  },
};

export type TrackOrderShape = {
  id: string;
  code: string;
  status: string;
  createdAt: Date;
  updatedAt?: Date;
  events?: { id?: string; status: string; note?: string; createdAt: Date }[];
};

// Advance one order forward (never backward, never past CANCELLED). Returns the
// possibly-updated order. All writes are best-effort — on serverless instances
// a failed write must never break reads.
export async function maybeAutoAdvance<T extends TrackOrderShape>(order: T | null): Promise<T | null> {
  if (!order) return order;
  try {
    if (order.status === "CANCELLED" || order.status === "DELIVERED") return order;
    const placedMin = (Date.now() - new Date(order.createdAt).getTime()) / 60000;
    let target = "PLACED";
    for (const step of ORDER_FLOW) {
      if (placedMin >= (STAGE_AFTER_MIN[step] ?? Infinity)) target = step;
    }
    const curIdx = ORDER_FLOW.indexOf(order.status as (typeof ORDER_FLOW)[number]);
    const tgtIdx = ORDER_FLOW.indexOf(target as (typeof ORDER_FLOW)[number]);
    if (tgtIdx <= curIdx) return order;

    const next = ORDER_FLOW[tgtIdx];
    const ntf = STAGE_NOTIFY[next];
    await db.order.update({
      where: { id: order.id },
      data: { status: next, events: { create: { status: next, note: `Auto-advanced to ${next}` } } },
    });
    // fill in any skipped stage events so the timeline stays complete
    const missing = ORDER_FLOW.slice(curIdx + 1, tgtIdx);
    if (missing.length) {
      await db.orderEvent.createMany({
        data: missing.map((st) => ({ orderId: order.id, status: st, note: `Auto-advanced to ${st}` })),
      });
    }
    if (ntf) {
      await notify({ userId: (order as { userId?: string }).userId ?? "", title: ntf.title(order.code), body: ntf.body, type: "ORDER", link: `/orders/${order.id}` }).catch(() => {});
    }
    return { ...order, status: next };
  } catch {
    return order;
  }
}

// Estimated delivery date: placement + 3 days (KARMA promise: 2-4 days)
export function etaDate(placedAt: string | Date): string {
  const d = new Date(placedAt);
  d.setDate(d.getDate() + 3);
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}
