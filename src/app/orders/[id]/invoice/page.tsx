"use client";
import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Printer, ShieldCheck, Coins } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { formatINR, formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { readStash } from "@/lib/order-stash";

type InvOrder = {
  id: string;
  code: string;
  status: string;
  itemsTotal: number;
  deliveryFee: number;
  discount: number;
  couponCode: string | null;
  coinsUsed: number;
  total: number;
  paymentMethod: string;
  paymentStatus: string;
  paymentRef?: string | null;
  createdAt: string;
  address: { name: string; phone: string; pincode: string; line: string; city: string; state?: string } | null;
  items: { id: string; name: string; price: number; qty: number; storeName?: string | null }[];
};

// Printable tax-invoice (demo). Owner-only data via /api/orders/[id].
export default function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t } = useI18n();
  const router = useRouter();
  const [order, setOrder] = useState<InvOrder | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    // Serverless-safe: fall back to the client stash when the DB row is on
    // another lambda instance (API 404).
    const fromStash = () => {
      const s = readStash(id);
      if (s) setOrder(s as InvOrder);
      else setMissing(true);
    };
    fetch(`/api/orders/${id}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => (d?.order ? setOrder(d.order) : fromStash()))
      .catch(fromStash);
  }, [id]);

  if (missing) {
    return (
      <div className="grid place-items-center rounded-md bg-card py-16 text-center">
        <p className="text-sm font-semibold">{t("product.notFound")}</p>
        <Button className="mt-4" onClick={() => router.push("/orders")}>{t("orders.title")}</Button>
      </div>
    );
  }
  if (!order) return <Skeleton className="h-96 rounded-xl" />;

  const invNo = order.code.replace("ORD", "INV");
  const paid = order.paymentStatus === "PAID";

  return (
    <div className="mx-auto max-w-2xl">
      {/* toolbar (hidden when printing) */}
      <div className="print:hidden mb-3 flex items-center justify-between px-1">
        <Button variant="outline" size="sm" className="h-9" onClick={() => router.push(`/orders/${id}`)}>
          {t("common.back")}
        </Button>
        <Button size="sm" className="h-9 gap-1.5 bg-fk-blue font-bold text-white hover:bg-fk-blue-dark" onClick={() => window.print()}>
          <Printer className="h-4 w-4" /> {t("invoice.print")}
        </Button>
      </div>

      <div className="invoice-sheet rounded-md bg-white p-6 text-stone-900 shadow-fk print:shadow-none">
        {/* letterhead */}
        <div className="karma-band flex items-center gap-3 rounded-lg p-4 text-white">
          <img src="/images/karma-medal-192.png" alt="" className="h-12 w-12 rounded-full ring-1 ring-[#C9A227]" />
          <div className="flex-1">
            <p className="text-lg font-extrabold tracking-wide">
              KARMA <span className="font-medium text-[#F4D774]">Auto Parts</span>
            </p>
            <p className="text-[10px] text-white/70">India&apos;s Auto Parts Marketplace · Action · Work · Duty</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-wide text-white/60">{t("invoice.taxInvoice")}</p>
            <p className="font-mono text-sm font-bold">{invNo}</p>
          </div>
        </div>

        {/* meta */}
        <div className="mt-4 grid grid-cols-2 gap-4 text-xs">
          <div>
            <p className="font-bold uppercase tracking-wide text-stone-400">{t("invoice.billedTo")}</p>
            {order.address ? (
              <>
                <p className="mt-1 text-sm font-bold">{order.address.name}</p>
                <p className="text-stone-600">{order.address.phone}</p>
                <p className="mt-0.5 text-stone-600">
                  {order.address.line}, {order.address.city}
                  {order.address.state ? `, ${order.address.state}` : ""} — {order.address.pincode}
                </p>
              </>
            ) : (
              <p className="mt-1 text-stone-600">—</p>
            )}
          </div>
          <div className="text-right">
            <p className="text-stone-600">
              {t("orders.placedOn")}: <span className="font-bold text-stone-900">{formatDate(order.createdAt)}</span>
            </p>
            <p className="mt-0.5 text-stone-600">
              {t("orders.orderNo")}: <span className="font-mono font-bold text-stone-900">{order.code}</span>
            </p>
            <p className="mt-0.5 text-stone-600">
              {t("orders.paymentMethod")}: <span className="font-bold text-stone-900">{order.paymentMethod}</span>
            </p>
            <p className={`mt-0.5 font-bold ${paid ? "text-green-700" : "text-amber-700"}`}>
              {paid ? `✓ ${t("invoice.paid")}` : t("invoice.unpaid")}
              {order.paymentRef ? <span className="ml-1 font-mono text-[11px] font-medium text-stone-600">{order.paymentRef}</span> : null}
            </p>
          </div>
        </div>

        {/* items */}
        <table className="mt-5 w-full text-xs">
          <thead>
            <tr className="border-b-2 border-stone-300 text-left uppercase tracking-wide text-stone-400">
              <th className="py-2 font-bold">#</th>
              <th className="py-2 font-bold">{t("invoice.item")}</th>
              <th className="py-2 text-center font-bold">{t("common.qty")}</th>
              <th className="py-2 text-right font-bold">{t("invoice.price")}</th>
              <th className="py-2 text-right font-bold">{t("common.total")}</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((it, i) => (
              <tr key={it.id} className="border-b border-stone-100">
                <td className="py-2.5">{i + 1}</td>
                <td className="py-2.5">
                  <p className="font-semibold">{it.name}</p>
                  {it.storeName && <p className="text-[10px] text-stone-500">🛍 {it.storeName}</p>}
                </td>
                <td className="py-2.5 text-center">{it.qty}</td>
                <td className="py-2.5 text-right">{formatINR(it.price)}</td>
                <td className="py-2.5 text-right font-bold">{formatINR(it.price * it.qty)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* totals */}
        <div className="mt-4 ml-auto w-full max-w-xs space-y-1.5 text-xs">
          <div className="flex justify-between">
            <span className="text-stone-500">{t("cart.itemsTotal")}</span>
            <span className="font-semibold">{formatINR(order.itemsTotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-500">{t("cart.deliveryFee")}</span>
            <span className="font-semibold">{order.deliveryFee === 0 ? t("common.free") : formatINR(order.deliveryFee)}</span>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between text-green-700">
              <span>
                {t("cart.discount")} {order.couponCode ? `(${order.couponCode})` : ""}
              </span>
              <span className="font-semibold">−{formatINR(order.discount)}</span>
            </div>
          )}
          {order.coinsUsed > 0 && (
            <div className="flex items-center justify-between text-[#C9A227]">
              <span className="flex items-center gap-1">
                <Coins className="h-3 w-3" /> {t("checkout.coinsApplied")}
              </span>
              <span className="font-semibold">−{formatINR(order.coinsUsed)}</span>
            </div>
          )}
          <div className="flex justify-between border-t-2 border-stone-300 pt-2 text-sm font-extrabold">
            <span>{t("cart.grandTotal")}</span>
            <span>{formatINR(order.total)}</span>
          </div>
        </div>

        {/* footer */}
        <div className="mt-6 border-t border-stone-200 pt-3 text-[10px] leading-relaxed text-stone-500">
          <p className="flex items-center gap-1 font-semibold text-stone-700">
            <ShieldCheck className="h-3 w-3 text-green-600" /> 7-day replacement · GST invoice available on request · support@karma-parts.in
          </p>
          <p className="mt-1">{t("invoice.computerGenerated")}</p>
        </div>
      </div>
    </div>
  );
}
