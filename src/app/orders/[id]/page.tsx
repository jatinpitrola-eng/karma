"use client";
import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, MapPin, Ban, Truck, Coins, Printer, Undo2, Wallet, RefreshCcw } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { formatINR, formatDate, parseImages } from "@/lib/format";
import { useSession } from "@/lib/store";
import { PartImg } from "@/components/product/part-img";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { StatusBadge, OrderTimeline } from "@/components/product/status-badge";
import { TrackProgress } from "@/components/product/track-progress";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

type Order = {
  id: string;
  code: string;
  status: string;
  total: number;
  itemsTotal: number;
  deliveryFee: number;
  discount: number;
  couponCode: string | null;
  coinsUsed: number;
  coinsEarned: number;
  paymentMethod: string;
  paymentStatus: string;
  paymentRef?: string | null;
  createdAt: string;
  address: { name: string; phone: string; pincode: string; line: string; city: string; state?: string } | null;
  items: { id: string; productId?: string | null; name: string; image: string; price: number; qty: number; storeName?: string | null }[];
  events: { id: string; status: string; createdAt: string }[];
};

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t } = useI18n();
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [missing, setMissing] = useState(false);
  // return request state
  const [retOpen, setRetOpen] = useState(false);
  const [retType, setRetType] = useState<"RETURN" | "REPLACE">("REPLACE");
  const [retReason, setRetReason] = useState("");
  const [retExisting, setRetExisting] = useState<{ id: string; status: string; type: string } | null>(null);
  const [retBusy, setRetBusy] = useState(false);
  const [reBusy, setReBusy] = useState(false);
  const [fromStash, setFromStash] = useState(false);

  // Order Again — put every line item back into the cart (skips unresolvable items)
  const reorder = async () => {
    if (!order) return;
    setReBusy(true);
    let ok = 0;
    try {
      for (const it of order.items) {
        // API items carry productId; stash-built items keep the product id in `id`
        const pid = it.productId ?? (fromStash ? it.id : null);
        if (!pid) continue;
        try {
          const res = await fetch("/api/cart", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ productId: pid, qty: it.qty }),
          });
          if (res.ok) ok += 1;
        } catch {}
      }
      const { toast } = await import("sonner");
      if (ok === 0) {
        toast.error(t("orders.reorderNone"));
        return;
      }
      toast.success(
        ok === order.items.length ? t("orders.reorderDone") : t("orders.reorderPartial", { ok, n: order.items.length }),
      );
      useSession.getState().refresh();
      router.push("/cart");
    } finally {
      setReBusy(false);
    }
  };

  const load = useCallback(() => {
    fetch(`/api/orders/${id}`, { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const d = await r.json();
        // also treat a null order (fresh instance) as a miss
        if (!d?.order) throw new Error();
        setOrder(d.order);
      })
      .catch(() => {
        // Serverless fallback: this instance may not have the order row —
        // use the client-side stash written right after placement.
        try {
          const c = localStorage.getItem(`karma:order:${id}`);
          const d = c ? JSON.parse(c) : null;
          if (d?.order) {
            setOrder(d.order);
            setFromStash(true);
            return;
          }
        } catch {
          /* ignore */
        }
        setMissing(true);
      });
  }, [id]);

  useEffect(load, [load]);

  // fetch any existing return request for this order (owner only)
  useEffect(() => {
    fetch("/api/returns", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const mine = (d?.returns ?? []).find((x: { orderCode: string }) => order?.code && x.orderCode === order.code);
        if (mine) setRetExisting({ id: mine.id, status: mine.status, type: mine.type });
      })
      .catch(() => {});
  }, [order?.code]);

  const submitReturn = async () => {
    setRetBusy(true);
    try {
      const res = await fetch("/api/returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: id, type: retType, reason: retReason }),
      });
      const data = await res.json();
      if (data.ok) {
        setRetExisting({ id: data.request.id, status: "OPEN", type: retType });
        setRetOpen(false);
        import("sonner").then(({ toast }) => toast.success(t("returns.submitted")));
      } else {
        import("sonner").then(({ toast }) => toast.error(t("common.error")));
      }
    } finally {
      setRetBusy(false);
    }
  };

  const cancelOrder = async () => {
    const res = await fetch(`/api/orders/${id}`, { method: "PATCH" });
    if (res.ok) {
      import("sonner").then(({ toast }) => toast.success(t("orders.cancelled")));
      load();
    } else {
      import("sonner").then(({ toast }) => toast.error(t("orders.cancelNotAllowed")));
    }
  };

  if (missing) {
    return (
      <div className="grid place-items-center rounded-md bg-card py-16 text-center">
        <p className="text-sm font-semibold">{t("product.notFound")}</p>
        <Button className="mt-4" onClick={() => router.push("/orders")}>{t("orders.title")}</Button>
      </div>
    );
  }

  if (!order) return <Skeleton className="h-96 rounded-xl" />;

  const canCancel = order.status === "PLACED" || order.status === "CONFIRMED";

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 px-1">
        <Link href="/orders" className="grid h-8 w-8 place-items-center rounded-full hover:bg-muted" aria-label={t("common.back")}>
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <h1 className="flex-1 font-mono text-sm font-bold">{order.code}</h1>
        <StatusBadge status={order.status} />
      </div>

      {/* items */}
      <section className="rounded-md bg-card p-4 shadow-fk">
        <h2 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("orders.items")}</h2>
        <div className="mt-3 space-y-3">
          {order.items.map((it) => {
            const img = parseImages(it.image)[0];
            return (
              <div key={it.id} className="flex items-center gap-3">
                <span className="h-14 w-14 shrink-0 overflow-hidden rounded border border-border/60 bg-white">
                  <PartImg src={img.url} alt={it.name} className="h-full w-full object-cover" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{it.name}</p>
                  {it.storeName && (
                    <p className="truncate text-[11px] text-muted-foreground">
                      <span aria-hidden>🛍</span> {it.storeName}
                    </p>
                  )}
                  <p className="text-[11px] text-muted-foreground">
                    {t("common.qty")}: {it.qty} × {formatINR(it.price)}
                  </p>
                </div>
                <span className="text-sm font-bold">{formatINR(it.price * it.qty)}</span>
              </div>
            );
          })}
        </div>
        <div className="mt-3 space-y-1.5 border-t pt-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">{t("cart.itemsTotal")}</span>
            <span className="font-medium">{formatINR(order.itemsTotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">{t("cart.deliveryFee")}</span>
            <span className={`font-medium ${order.deliveryFee === 0 ? "text-green-700" : ""}`}>
              {order.deliveryFee === 0 ? t("common.free") : formatINR(order.deliveryFee)}
            </span>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between text-green-700">
              <span>{t("cart.couponApplied", { code: order.couponCode ?? "" })}</span>
              <span className="font-medium">−{formatINR(order.discount)}</span>
            </div>
          )}
          {order.coinsUsed > 0 && (
            <div className="flex justify-between text-[#C9A227]">
              <span className="flex items-center gap-1">
                <Coins className="h-3.5 w-3.5" /> {t("checkout.coinsApplied")}
              </span>
              <span className="font-medium">−{formatINR(order.coinsUsed)}</span>
            </div>
          )}
          <div className="flex justify-between border-t pt-2 text-base font-bold">
            <span>{t("cart.grandTotal")}</span>
            <span>{formatINR(order.total)}</span>
          </div>
          <p className="pt-1 text-[11px] text-muted-foreground">
            {t("orders.paymentMethod")}: <span className="font-semibold text-foreground">{order.paymentMethod}</span>
            {order.paymentStatus === "PAID" ? (
              <span className="text-green-700"> · ✓ {t("invoice.paid")}{order.paymentRef ? ` · ${order.paymentRef}` : ""}</span>
            ) : order.paymentMethod !== "COD" ? (
              <span className="font-semibold text-amber-700"> · {t("pay.pendingLabel")}</span>
            ) : (
              <span> ({t("checkout.codDesc")})</span>
            )}
          </p>
          {order.coinsUsed > 0 && (
            <p className="text-[11px] text-muted-foreground">
              {t("orders.coinsNote", { used: order.coinsUsed, earned: order.coinsEarned })}
            </p>
          )}
        </div>
      </section>

      {/* actions — pay now / invoice / return */}
      <div className="grid grid-cols-2 gap-2.5">
        {order.paymentMethod !== "COD" && order.paymentStatus !== "PAID" && order.status !== "CANCELLED" && (
          <Button
            className="col-span-2 h-11 gap-1.5 bg-fk-blue font-bold text-white hover:bg-fk-blue-dark"
            onClick={() => router.push(`/pay/${order.id}`)}
          >
            <Wallet className="h-4 w-4" /> {t("pay.payNowTitle")}
          </Button>
        )}
        {order.status !== "CANCELLED" && (
          <Button
            variant="outline"
            className="col-span-2 h-11 gap-1.5 font-bold text-fk-blue hover:bg-accent"
            disabled={reBusy}
            onClick={reorder}
          >
            <RefreshCcw className={cn("h-4 w-4", reBusy && "animate-spin")} /> {t("orders.reorder")}
          </Button>
        )}
        <Button variant="outline" className="h-11 gap-1.5 font-bold" onClick={() => router.push(`/orders/${order.id}/invoice`)}>
          <Printer className="h-4 w-4" /> {t("invoice.print")}
        </Button>
        {order.status === "DELIVERED" && (
          retExisting ? (
            <div className="flex h-11 items-center justify-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 text-xs font-bold text-amber-700">
              <Undo2 className="h-4 w-4" />
              {t("returns.requestStatus", { type: retExisting.type, status: retExisting.status })}
            </div>
          ) : (
            <Button variant="outline" className="h-11 gap-1.5 font-bold" onClick={() => setRetOpen(true)}>
              <Undo2 className="h-4 w-4" /> {t("returns.request")}
            </Button>
          )
        )}
      </div>

      {/* return / replacement dialog */}
      <Dialog open={retOpen} onOpenChange={setRetOpen}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle>{t("returns.dialogTitle")}</DialogTitle>
            <DialogDescription className="text-xs">{t("returns.dialogSub")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-2.5">
              {(["REPLACE", "RETURN"] as const).map((tp) => (
                <button
                  key={tp}
                  onClick={() => setRetType(tp)}
                  className={cn(
                    "rounded-lg border p-3 text-xs font-bold transition-colors",
                    retType === tp ? "border-primary bg-secondary" : "hover:bg-muted/60"
                  )}
                >
                  {tp === "REPLACE" ? t("returns.replace") : t("returns.return")}
                </button>
              ))}
            </div>
            <Textarea
              value={retReason}
              onChange={(e) => setRetReason(e.target.value)}
              placeholder={t("returns.reasonPlaceholder")}
              rows={3}
            />
            <Button className="h-11 w-full font-bold" disabled={retBusy || retReason.trim().length < 5} onClick={submitReturn}>
              {retBusy ? t("common.loading") : t("returns.submit")}
            </Button>
            <p className="text-center text-[10px] text-muted-foreground">{t("returns.policyNote")}</p>
          </div>
        </DialogContent>
      </Dialog>

      {/* live tracking — KARMA Express */}
      <section className="karma-band relative overflow-hidden rounded-md p-4">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-black/40 ring-1 ring-[#C9A227]/80">
            <img src="/images/karma-medal-192.png" alt="" className="h-9 w-9 rounded-full object-cover" draggable={false} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-white">{t("track.courier")}</p>
            <p className="font-mono text-[11px] text-[#F4D774]">
              {t("track.trackingId")}: KX{order.code.replace(/[^0-9]/g, "")}
            </p>
          </div>
          <StatusBadge status={order.status} />
        </div>
        {order.status !== "CANCELLED" && (
          <>
            <div className="mt-3.5 rounded-md bg-white/95 p-3.5 shadow-md">
              <TrackProgress status={order.status} />
            </div>
            {order.status !== "DELIVERED" && (
              <p className="mt-2.5 flex items-center gap-1.5 text-[11px] font-semibold text-white/90">
                <Truck className="h-3.5 w-3.5" /> {t("track.eta")}: {new Date(new Date(order.createdAt).getTime() + 3 * 86400000).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}
              </p>
            )}
          </>
        )}
      </section>

      {/* timeline */}
      <section className="rounded-md bg-card p-4 shadow-fk">
        <h2 className="mb-3.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">{t("orders.timeline")}</h2>
        <OrderTimeline events={order.events} status={order.status} />
      </section>

      {/* address */}
      <section className="rounded-md bg-card p-4 shadow-fk">
        <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
          <MapPin className="h-3.5 w-3.5" /> {t("checkout.deliveryAddress")}
        </h2>
        {order.address ? (
          <div className="mt-2">
            <p className="text-sm font-bold">
              {order.address.name}
              {order.address.phone && (
                <span className="font-normal text-muted-foreground"> · {order.address.phone}</span>
              )}
            </p>
            {order.address.line && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{order.address.line}</p>}
            <p className="text-xs leading-relaxed text-muted-foreground">
              {order.address.city}
              {order.address.state ? `, ${order.address.state}` : ""} — {order.address.pincode}
            </p>
          </div>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">{t("orders.addressUnavailable")}</p>
        )}
        <p className="mt-1 text-[11px] text-muted-foreground">
          {t("orders.placedOn")}: {formatDate(order.createdAt)}
        </p>
      </section>

      {canCancel && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" className="h-11 w-full border-red-200 font-bold text-red-600 hover:bg-red-50">
              <Ban className="mr-2 h-4 w-4" /> {t("orders.cancel")}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent className="max-w-sm rounded-2xl">
            <AlertDialogHeader>
              <AlertDialogTitle>{t("orders.cancelTitle")}</AlertDialogTitle>
              <AlertDialogDescription>{t("orders.cancelBody")}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
              <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={cancelOrder}>
                {t("common.yes")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}
