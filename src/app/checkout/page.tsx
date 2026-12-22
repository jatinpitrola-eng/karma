"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MapPin, Plus, Banknote, Smartphone, CheckCircle2, Loader2, BadgeCheck, CreditCard, Landmark, Ticket, Coins, Tag, ChevronDown } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { formatINR } from "@/lib/format";
import { useSession } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { stashFromApi, writeStash, buildMinimalOrder, type StashAddress } from "@/lib/order-stash";

type Address = { id: string; name: string; phone: string; pincode: string; line: string; city: string; state: string; isDefault: boolean };
type CartData = { items: { qty: number; product: { id: string; name: string; price: number; images: string; retailer?: { businessName: string } | null } }[]; itemsTotal: number; deliveryFee: number } | null;
type CouponRow = { code: string; title: string; type: string; value: number; minOrder: number };
type Applied = { code: string; discount: number; freeShip: boolean } | null;

function CheckoutInner() {
  const { t } = useI18n();
  const router = useRouter();
  const sp = useSearchParams();
  const me = useSession((s) => s.me);
  const refresh = useSession((s) => s.refresh);

  const [cart, setCart] = useState<CartData>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", pincode: "", line: "", city: "", state: "", save: true });
  const [payment, setPayment] = useState<"COD" | "UPI" | "CARD" | "NETBANKING">("COD");
  const [placing, setPlacing] = useState(false);
  const [placed, setPlaced] = useState<{ id: string; code: string } | null>(null);

  // coupons
  const [couponInput, setCouponInput] = useState(sp.get("coupon") ?? "");
  const [applied, setApplied] = useState<Applied>(null);
  const [couponErr, setCouponErr] = useState("");
  const [offers, setOffers] = useState<CouponRow[]>([]);
  const [offersOpen, setOffersOpen] = useState(false);

  // KarmaCoins
  const [coins, setCoins] = useState(0);
  const [useCoins, setUseCoins] = useState(false);

  const loadAll = useCallback(async () => {
    const [cartRes, addrRes, offerRes] = await Promise.all([
      fetch("/api/cart", { cache: "no-store" }),
      fetch("/api/addresses", { cache: "no-store" }),
      fetch("/api/coupons", { cache: "no-store" }),
    ]);
    const cartData = await cartRes.json();
    setCart(cartData);
    const addrData = await addrRes.json();
    setAddresses(addrData.addresses ?? []);
    const def = (addrData.addresses ?? [])[0];
    if (def) setSelected(def.id);
    const offerData = await offerRes.json();
    setOffers(offerData.coupons ?? []);
  }, []);

  useEffect(() => {
    if (me) {
      loadAll();
      setCoins((me as { coins?: number }).coins ?? 0);
    }
  }, [me, loadAll]);

  const saveAddress = async () => {
    if (!form.name || !form.phone || !form.pincode || !form.line || !form.city) {
      import("sonner").then(({ toast }) => toast.error(t("checkout.addressRequired")));
      return;
    }
    const res = await fetch("/api/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (data.ok) {
      setAddresses((prev) => [data.address, ...prev]);
      setSelected(data.address.id);
      setShowForm(false);
    }
  };

  const applyCoupon = async (code: string) => {
    const itemsTotal = cart?.itemsTotal ?? 0;
    const deliveryFee = itemsTotal >= 999 ? 0 : 49;
    const res = await fetch("/api/coupon", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, itemsTotal, deliveryFee }),
    });
    const data = await res.json();
    if (data.ok) {
      setApplied({ code: data.code, discount: data.discount, freeShip: !!data.freeShip });
      setCouponInput(data.code);
      setCouponErr("");
      import("sonner").then(({ toast }) => toast.success(t("checkout.couponAppliedToast", { code: data.code })));
    } else {
      setApplied(null);
      setCouponErr(data.error === "MIN_ORDER" ? t("checkout.couponMin", { amount: formatINR(data.minOrder) }) : t("checkout.couponInvalid"));
    }
  };

  const itemsTotal = cart?.itemsTotal ?? 0;
  const baseDelivery = itemsTotal >= 999 ? 0 : 49;
  const couponDiscountVal = applied ? applied.discount : 0;
  const freeShip = !!applied?.freeShip;
  const deliveryFee = freeShip ? 0 : baseDelivery;
  const coinsMax = Math.min(coins, Math.floor(itemsTotal * 0.2));
  const coinsUsed = useCoins ? coinsMax : 0;
  const total = Math.max(1, itemsTotal + deliveryFee - couponDiscountVal - coinsUsed);

  const placeOrder = async () => {
    if (!selected && !addresses.length) {
      import("sonner").then(({ toast }) => toast.error(t("checkout.addressRequired")));
      return;
    }
    doPlace(payment);
  };

  const doPlace = async (method: "COD" | "UPI" | "CARD" | "NETBANKING") => {
    setPlacing(true);
    try {
      // Send the full address snapshot along with the id — a fresh lambda
      // instance may not have a just-added Address row in its DB copy.
      const selAddr = addresses.find((a) => a.id === selected);
      const addrSnapshot: StashAddress | null = selAddr
        ? { name: selAddr.name, phone: selAddr.phone, pincode: selAddr.pincode, line: selAddr.line, city: selAddr.city, state: selAddr.state }
        : null;
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          addressId: selected,
          address: addrSnapshot,
          paymentMethod: method,
          couponCode: applied?.code,
          useCoins: useCoins && coinsMax > 0,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        refresh();
        stashPlacedOrder(String(data.orderId), String(data.code), method, addrSnapshot);
        if (data.needsPayment) {
          router.push(`/pay/${data.orderId}`);
        } else {
          setPlaced({ id: data.orderId, code: data.code });
        }
      } else {
        import("sonner").then(({ toast }) => toast.error(t("common.error")));
      }
    } finally {
      setPlacing(false);
    }
  };

  // Serverless-safe stash: mirror the order into localStorage so detail /
  // list / pay / track / invoice still work if a later request lands on a
  // fresh instance whose DB only has the seed snapshot.
  const stashPlacedOrder = (
    orderId: string,
    code: string,
    method: string,
    addr: StashAddress | null,
  ) => {
    const minimal = buildMinimalOrder({
      id: orderId,
      code,
      userId: me?.id ?? "",
      paymentMethod: method,
      address: addr,
      items: (cart?.items ?? []).map((i) => ({
        id: i.product.id,
        productId: i.product.id,
        name: i.product.name,
        image: i.product.images,
        price: i.product.price,
        qty: i.qty || 1,
      })),
      itemsTotal,
      deliveryFee,
      discount: couponDiscountVal,
      freeShip,
      couponCode: applied?.code ?? null,
      coinsUsed,
    });
    // Write the client-built copy synchronously so it exists before the
    // redirect, then try to upgrade it with the authoritative API copy.
    writeStash(minimal);
    stashFromApi(orderId, minimal);
  };

  if (placed) {
    return (
      <div className="grid place-items-center rounded-md bg-card py-16 text-center">
        <span className="tick-in grid h-20 w-20 place-items-center rounded-full bg-green-100">
          <CheckCircle2 className="h-12 w-12 text-green-600" />
        </span>
        <p className="mt-4 text-base font-bold text-green-700">{t("checkout.orderPlaced")}</p>
        <p className="mt-1 font-mono text-sm text-muted-foreground">{placed.code}</p>
        <div className="mt-5 flex gap-2.5">
          <Button variant="outline" onClick={() => router.push("/")}>{t("checkout.continueShopping")}</Button>
          <Button onClick={() => router.push(`/orders/${placed.id}`)}>{t("checkout.viewOrder")}</Button>
        </div>
      </div>
    );
  }

  if (!me) {
    return (
      <div className="grid place-items-center rounded-md bg-card py-16 text-center">
        <p className="text-sm font-semibold">{t("checkout.loginRequired")}</p>
        <Button className="mt-4" onClick={() => router.push("/auth/login?next=/checkout")}>{t("account.loginNow")}</Button>
      </div>
    );
  }

  if (!cart) return <Skeleton className="h-96 rounded-xl" />;

  if (cart.items.length === 0) {
    return (
      <div className="grid place-items-center rounded-md bg-card py-16 text-center">
        <p className="text-sm font-semibold">{t("checkout.emptyCart")}</p>
        <Button className="mt-4" onClick={() => router.push("/")}>{t("cart.startShopping")}</Button>
      </div>
    );
  }

  const payMethods = [
    { key: "COD" as const, icon: Banknote, label: t("checkout.cod"), desc: t("checkout.codDesc") },
    { key: "UPI" as const, icon: Smartphone, label: t("checkout.upi"), desc: t("checkout.upiDesc") },
    { key: "CARD" as const, icon: CreditCard, label: t("pay.card"), desc: t("pay.cardDesc") },
    { key: "NETBANKING" as const, icon: Landmark, label: t("pay.netbanking"), desc: t("pay.netbankingDesc") },
  ];

  return (
    <div className="space-y-4">
      <h1 className="px-1 text-lg font-bold">{t("checkout.title")}</h1>

      {/* address */}
      <section className="rounded-md bg-card p-4 shadow-fk">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-fk-blue" />
          <h2 className="flex-1 text-sm font-bold">{t("checkout.deliveryAddress")}</h2>
          {!showForm && (
            <Button variant="ghost" size="sm" className="h-8 gap-1 text-xs font-semibold text-foreground" onClick={() => setShowForm(true)}>
              <Plus className="h-3.5 w-3.5" /> {t("checkout.addNew")}
            </Button>
          )}
        </div>

        <div className="mt-3 space-y-2.5">
          {addresses.map((a) => (
            <button
              key={a.id}
              onClick={() => setSelected(a.id)}
              className={cn(
                "flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors",
                selected === a.id ? "border-primary bg-secondary" : "hover:bg-muted/50"
              )}
            >
              <span className={cn("mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border-2", selected === a.id ? "border-primary" : "border-muted-foreground/40")}>
                {selected === a.id && <span className="h-2 w-2 rounded-full bg-primary" />}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold">
                  {a.name} <span className="font-normal text-muted-foreground">· {a.phone}</span>
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {a.line}, {a.city} — {a.pincode}
                </span>
              </span>
            </button>
          ))}

          {showForm && (
            <div className="space-y-2.5 rounded-lg border p-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1"><Label htmlFor="f-name">{t("checkout.name")}</Label><Input id="f-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                <div className="space-y-1"><Label htmlFor="f-phone">{t("checkout.phone")}</Label><Input id="f-phone" inputMode="numeric" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })} /></div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1"><Label htmlFor="f-pin">{t("checkout.pincode")}</Label><Input id="f-pin" inputMode="numeric" value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value.replace(/\D/g, "").slice(0, 6) })} /></div>
                <div className="space-y-1"><Label htmlFor="f-city">{t("checkout.city")}</Label><Input id="f-city" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
              </div>
              <div className="space-y-1"><Label htmlFor="f-line">{t("checkout.address")}</Label><Input id="f-line" value={form.line} onChange={(e) => setForm({ ...form, line: e.target.value })} /></div>
              <div className="flex gap-2 pt-1">
                <Button size="sm" className="flex-1" onClick={saveAddress}>{t("common.save")}</Button>
                <Button size="sm" variant="outline" className="flex-1" onClick={() => setShowForm(false)}>{t("common.cancel")}</Button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* coupons */}
      <section className="rounded-md bg-card p-4 shadow-fk">
        <h2 className="flex items-center gap-1.5 text-sm font-bold">
          <Ticket className="h-4 w-4 text-fk-blue" /> {t("checkout.coupons")}
        </h2>
        <div className="mt-3 flex gap-2">
          <Input
            value={couponInput}
            onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
            placeholder={t("checkout.couponPlaceholder")}
            className="h-10 flex-1 font-mono uppercase"
          />
          <Button className="h-10 px-5" onClick={() => (couponInput ? applyCoupon(couponInput) : setCouponErr(t("checkout.couponInvalid")))}>
            {t("common.apply")}
          </Button>
        </div>
        {couponErr && <p className="mt-2 text-xs font-semibold text-red-600">{couponErr}</p>}
        {applied && (
          <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-green-700">
            <Tag className="h-3.5 w-3.5" /> {applied.code} −{formatINR(applied.discount)}{applied.freeShip ? ` + ${t("cart.freeDelivery")}` : ""}
            <button className="ml-1 text-[11px] font-semibold text-muted-foreground underline" onClick={() => { setApplied(null); setCouponInput(""); }}>
              {t("common.remove")}
            </button>
          </p>
        )}

        <button onClick={() => setOffersOpen((v) => !v)} className="mt-3 flex w-full items-center gap-1.5 text-xs font-bold text-fk-blue">
          <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", offersOpen && "rotate-180")} />
          {t("checkout.availableOffers", { n: offers.length })}
        </button>
        {offersOpen && (
          <div className="mt-2.5 space-y-2">
            {offers.map((c) => (
              <div key={c.code} className="flex items-center gap-2.5 rounded-lg border border-dashed p-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-secondary text-xs font-extrabold text-fk-blue">
                  {c.type === "PERCENT" ? `${c.value}%` : c.type === "FLAT" ? "₹" : "🚚"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-xs font-extrabold">{c.code}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{c.title}</p>
                </div>
                <Button size="sm" variant="outline" className="h-7 px-3 text-[11px] font-bold text-fk-blue" onClick={() => applyCoupon(c.code)}>
                  {t("common.apply")}
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* KarmaCoins */}
      {coins > 0 && itemsTotal > 0 && (
        <section className="rounded-md bg-card p-4 shadow-fk">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#C9A227]/15">
              <Coins className="h-5 w-5 text-[#C9A227]" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">{t("checkout.coinsTitle", { n: coins })}</p>
              <p className="text-[11px] text-muted-foreground">{t("checkout.coinsSub")}</p>
            </div>
            <button
              role="switch"
              aria-checked={useCoins}
              onClick={() => setUseCoins((v) => !v)}
              className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors", useCoins ? "bg-green-600" : "bg-muted")}
            >
              <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all", useCoins ? "left-[22px]" : "left-0.5")} />
            </button>
          </div>
          {useCoins && coinsMax > 0 && (
            <p className="mt-2 rounded-lg bg-green-50 px-3 py-2 text-xs font-bold text-green-700">
              −{formatINR(coinsMax)} · {t("checkout.coinsUsing", { n: coinsMax })}
            </p>
          )}
        </section>
      )}

      {/* payment */}
      <section className="rounded-md bg-card p-4 shadow-fk">
        <h2 className="text-sm font-bold">{t("checkout.paymentMethod")}</h2>
        <RadioGroup value={payment} onValueChange={(v) => setPayment(v as typeof payment)} className="mt-3 gap-2.5">
          {payMethods.map((m) => {
            const Icon = m.icon;
            return (
              <label key={m.key} className={cn("flex cursor-pointer items-center gap-3 rounded-lg border p-3.5 transition-colors", payment === m.key ? "border-primary bg-secondary" : "hover:bg-muted/50")}>
                <RadioGroupItem value={m.key} />
                <Icon className="h-5 w-5 text-fk-blue" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold">{m.label}</span>
                  <span className="block text-xs text-muted-foreground">{m.desc}</span>
                </span>
              </label>
            );
          })}
        </RadioGroup>
      </section>

      {/* summary + place */}
      <section className="rounded-md bg-card p-4 shadow-fk">
        <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{t("checkout.orderSummary")}</p>
        <div className="mt-2 space-y-1">
          {cart.items.map((i) => (
            <div key={i.product.id} className="flex justify-between gap-3 text-xs">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-foreground">{i.product.name}</span>
                {i.product.retailer?.businessName && (
                  <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                    <span aria-hidden>🛍</span> {i.product.retailer.businessName}
                  </span>
                )}
              </span>
              <span className="shrink-0 self-center font-medium">{formatINR(i.product.price)}</span>
            </div>
          ))}
        </div>
        <div className="mt-3 space-y-1.5 border-t pt-2.5 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">{t("cart.itemsTotal")}</span>
            <span className="font-medium">{formatINR(itemsTotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">{t("cart.deliveryFee")}</span>
            <span className={`font-medium ${deliveryFee === 0 ? "text-green-700" : ""}`}>
              {deliveryFee === 0 ? t("common.free") : formatINR(deliveryFee)}
            </span>
          </div>
          {couponDiscountVal > 0 && (
            <div className="flex justify-between text-green-700">
              <span>{t("cart.couponApplied", { code: applied!.code })}</span>
              <span className="font-medium">−{formatINR(couponDiscountVal)}</span>
            </div>
          )}
          {coinsUsed > 0 && (
            <div className="flex justify-between text-green-700">
              <span>{t("checkout.coinsApplied")}</span>
              <span className="font-medium">−{formatINR(coinsUsed)}</span>
            </div>
          )}
          <div className="flex justify-between border-t pt-2 text-base font-bold">
            <span>{t("cart.grandTotal")}</span>
            <span>{formatINR(total)}</span>
          </div>
        </div>
        <Button className="mt-3.5 h-11 w-full rounded-sm bg-fk-coral font-bold text-white hover:bg-fk-orange" disabled={placing || (!selected && addresses.length === 0)} onClick={placeOrder}>
          {placing ? t("checkout.placing") : payment === "COD" ? t("checkout.placeOrder") : t("checkout.payOnline")}
        </Button>
        <p className="mt-2.5 flex items-center justify-center gap-1 text-[11px] text-muted-foreground">
          <BadgeCheck className="h-3.5 w-3.5 text-green-600" /> {t("product.verifiedSeller")} · {t("product.codAvailable")}
        </p>
      </section>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <CheckoutInner />
    </Suspense>
  );
}
