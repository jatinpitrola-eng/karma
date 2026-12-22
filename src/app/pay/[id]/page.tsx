"use client";
import { use, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Smartphone, CreditCard, Landmark, Loader2, ShieldCheck, CheckCircle2, XCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { formatINR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { readStash, markStashPaid, type StashOrder } from "@/lib/order-stash";

type PayOrder = {
  id: string;
  code: string;
  total: number;
  paymentMethod: string; // UPI | CARD | NETBANKING
  paymentStatus: string;
};

const BANKS = ["SBI", "HDFC Bank", "ICICI Bank", "Axis Bank", "Bank of Baroda", "Kotak Mahindra"];

type Step = "details" | "processing" | "success" | "failed";

export default function PayGatewayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t } = useI18n();
  const router = useRouter();

  const [order, setOrder] = useState<PayOrder | null>(null);
  const [missing, setMissing] = useState(false);
  const [method, setMethod] = useState<"UPI" | "CARD" | "NETBANKING">("UPI");
  const [step, setStep] = useState<Step>("details");
  const [ref, setRef] = useState("");
  const [fromStash, setFromStash] = useState(false);

  // method fields
  const [vpa, setVpa] = useState("");
  const [cardNo, setCardNo] = useState("");
  const [cardName, setCardName] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [bank, setBank] = useState(BANKS[0]);
  const [err, setErr] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // Serverless-safe: the order row lives on the instance that placed it —
    // fall back to the client-side stash when this API lands elsewhere.
    const useStash = (o: StashOrder) => {
      if (o.paymentStatus === "PAID" || o.paymentMethod === "COD") {
        router.replace(`/orders/${id}`);
        return;
      }
      setOrder(o as PayOrder);
      setFromStash(true);
      if (o.paymentMethod && o.paymentMethod !== "UPI") setMethod(o.paymentMethod as "CARD" | "NETBANKING");
    };
    fetch(`/api/orders/${id}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        const o = d?.order as PayOrder | undefined;
        if (!o) {
          const s = readStash(id);
          if (s) useStash(s);
          else setMissing(true);
          return;
        }
        if (o.paymentStatus === "PAID") {
          router.replace(`/orders/${id}`);
          return;
        }
        if (o.paymentMethod === "COD") {
          router.replace(`/orders/${id}`);
          return;
        }
        setOrder(o);
        if (o.paymentMethod !== "UPI") setMethod(o.paymentMethod as "CARD" | "NETBANKING");
      })
      .catch(() => {
        const s = readStash(id);
        if (s) useStash(s);
        else setMissing(true);
      });
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [id, router]);

  const validate = (): string => {
    if (method === "UPI" && !/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(vpa.trim())) return t("pay.errVpa");
    if (method === "CARD") {
      if (cardNo.replace(/\s/g, "").length !== 16) return t("pay.errCard");
      if (!/^\d{2}\/\d{2}$/.test(expiry)) return t("pay.errExpiry");
      if (cvv.length !== 3) return t("pay.errCvv");
    }
    return "";
  };

  // Mirrors the server ref format (payments/confirm route).
  const genRef = () =>
    `PAY-${Date.now().toString(36).toUpperCase()}${Math.floor(Math.random() * 90 + 10)}`;

  const pay = () => {
    const e = validate();
    if (e) {
      setErr(e);
      return;
    }
    setErr("");
    setStep("processing");
    timer.current = setTimeout(async () => {
      const localDone = (r: string) => {
        markStashPaid(id, r);
        setRef(r);
        setStep("success");
        timer.current = setTimeout(() => router.replace(`/orders/${id}`), 1600);
      };
      try {
        const res = await fetch("/api/payments/confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: id }),
        });
        const data = await res.json();
        if (data.ok) {
          // keep the stash in sync so detail/list stay correct after instance resets
          markStashPaid(id, String(data.ref));
          setRef(String(data.ref));
          setStep("success");
          timer.current = setTimeout(() => router.replace(`/orders/${id}`), 1600);
        } else if (fromStash || readStash(id)) {
          // Order row out of reach (fresh instance) — complete the demo
          // payment against the client-side copy instead of failing.
          localDone(genRef());
        } else {
          setStep("failed");
        }
      } catch {
        if (fromStash || readStash(id)) localDone(genRef());
        else setStep("failed");
      }
    }, 2600);
  };

  if (missing) {
    return (
      <div className="grid min-h-[60vh] place-items-center px-4">
        <div className="rounded-xl bg-card p-8 text-center shadow-fk">
          <XCircle className="mx-auto h-10 w-10 text-red-500" />
          <p className="mt-3 text-sm font-semibold">{t("product.notFound")}</p>
          <Button className="mt-4" onClick={() => router.push("/orders")}>{t("orders.title")}</Button>
        </div>
      </div>
    );
  }
  if (!order) return <div className="max-w-md mx-auto py-8"><Skeleton className="h-96 rounded-xl" /></div>;

  const detail = order.paymentMethod;

  return (
    <div className="mx-auto max-w-md py-4">
      {/* gateway chrome */}
      <div className="rounded-t-2xl bg-stone-900 px-5 pb-5 pt-6 text-white shadow-fk">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2.5">
            <img src="/images/karma-medal-192.png" alt="" className="h-9 w-9 rounded-full ring-1 ring-[#C9A227]" />
            <span className="text-sm font-extrabold tracking-wide">
              KARMA <span className="font-medium text-[#F4D774]">Pay</span>
            </span>
          </span>
          <span className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold text-[#F4D774]">
            <ShieldCheck className="h-3 w-3" /> 256-bit
          </span>
        </div>
        <p className="mt-4 text-[11px] uppercase tracking-wide text-white/50">{t("pay.payableTo")} KARMA Auto Parts</p>
        <p className="mt-0.5 text-3xl font-extrabold">{formatINR(order.total)}</p>
        <p className="mt-1 font-mono text-[11px] text-white/60">
          {order.code} · {detail}
        </p>
      </div>

      <div className="rounded-b-2xl border border-t-0 border-border bg-card p-5 shadow-fk">
        {step === "details" && (
          <>
            {/* method tabs */}
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { key: "UPI", icon: Smartphone, label: t("checkout.upi") },
                  { key: "CARD", icon: CreditCard, label: t("pay.card") },
                  { key: "NETBANKING", icon: Landmark, label: t("pay.netbanking") },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.key}
                    onClick={() => { setMethod(m.key); setErr(""); }}
                    className={cn(
                      "flex flex-col items-center gap-1.5 rounded-xl border p-3 text-[11px] font-bold transition-colors",
                      method === m.key ? "border-primary bg-secondary text-foreground" : "text-muted-foreground hover:bg-muted/60"
                    )}
                  >
                    <Icon className={cn("h-5 w-5", method === m.key ? "text-fk-blue" : "text-muted-foreground")} />
                    {m.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 space-y-3.5">
              {method === "UPI" && (
                <div className="space-y-1.5">
                  <Label htmlFor="vpa">{t("checkout.upiVpa")}</Label>
                  <Input id="vpa" value={vpa} onChange={(e) => setVpa(e.target.value)} placeholder="yourname@okhdfc" className="h-11" />
                  <p className="text-[11px] text-muted-foreground">{t("pay.upiAnyApp")}</p>
                </div>
              )}

              {method === "CARD" && (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="cardNo">{t("pay.cardNumber")}</Label>
                    <Input
                      id="cardNo"
                      inputMode="numeric"
                      autoComplete="cc-number"
                      value={cardNo}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, "").slice(0, 16);
                        setCardNo(digits.replace(/(\d{4})(?=\d)/g, "$1 "));
                      }}
                      placeholder="4111 1111 1111 1111"
                      className="h-11 font-mono"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="cardName">{t("pay.nameOnCard")}</Label>
                    <Input id="cardName" value={cardName} onChange={(e) => setCardName(e.target.value.toUpperCase())} placeholder="AARAV SHAH" className="h-11" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="exp">{t("pay.expiry")}</Label>
                      <Input
                        id="exp"
                        inputMode="numeric"
                        value={expiry}
                        onChange={(e) => {
                          const d = e.target.value.replace(/\D/g, "").slice(0, 4);
                          setExpiry(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d);
                        }}
                        placeholder="MM/YY"
                        className="h-11 font-mono"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="cvv">CVV</Label>
                      <Input
                        id="cvv"
                        inputMode="numeric"
                        type="password"
                        value={cvv}
                        onChange={(e) => setCvv(e.target.value.replace(/\D/g, "").slice(0, 3))}
                        placeholder="•••"
                        className="h-11 font-mono"
                      />
                    </div>
                  </div>
                </>
              )}

              {method === "NETBANKING" && (
                <div className="space-y-2">
                  <Label>{t("pay.selectBank")}</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {BANKS.map((b) => (
                      <button
                        key={b}
                        onClick={() => setBank(b)}
                        className={cn(
                          "rounded-lg border px-3 py-2.5 text-xs font-bold transition-colors",
                          bank === b ? "border-primary bg-secondary" : "hover:bg-muted/60"
                        )}
                      >
                        {b}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {err && <p className="text-xs font-semibold text-red-600">{err}</p>}

              <Button className="h-12 w-full rounded-sm bg-fk-blue font-bold text-white hover:bg-fk-blue-dark" onClick={pay}>
                {t("pay.payNow", { amount: formatINR(order.total) })}
              </Button>
              <button
                onClick={() => router.push(`/orders/${id}`)}
                className="w-full text-center text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                {t("pay.cancelPay")}
              </button>
              <p className="rounded-lg bg-muted px-3 py-2 text-center text-[10px] leading-relaxed text-muted-foreground">
                {t("pay.demoNote")}
              </p>
            </div>
          </>
        )}

        {step === "processing" && (
          <div className="grid place-items-center py-12 text-center">
            <Loader2 className="h-10 w-10 animate-spin text-fk-blue" />
            <p className="mt-4 text-sm font-bold">{t("pay.processing")}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {method === "NETBANKING" ? bank : method} · {t("pay.doNotClose")}
            </p>
          </div>
        )}

        {step === "success" && (
          <div className="grid place-items-center py-10 text-center">
            <span className="tick-in grid h-20 w-20 place-items-center rounded-full bg-green-100">
              <CheckCircle2 className="h-12 w-12 text-green-600" />
            </span>
            <p className="mt-4 text-base font-bold text-green-700">{t("pay.success")}</p>
            <p className="font-mono text-xs text-muted-foreground">{ref}</p>
            <p className="mt-2 text-[11px] text-muted-foreground">{t("pay.redirecting")}</p>
          </div>
        )}

        {step === "failed" && (
          <div className="grid place-items-center py-10 text-center">
            <XCircle className="h-14 w-14 text-red-500" />
            <p className="mt-3 text-sm font-bold text-red-700">{t("pay.failed")}</p>
            <Button className="mt-4" onClick={() => setStep("details")}>{t("common.retry")}</Button>
          </div>
        )}
      </div>

      <p className="mt-4 flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground">
        <ShieldCheck className="h-3.5 w-3.5 text-green-600" /> {t("pay.secureNote")}
      </p>
    </div>
  );
}
