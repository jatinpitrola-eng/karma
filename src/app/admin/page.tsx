"use client";
import { useCallback, useEffect, useState } from "react";
import { Shield, LayoutDashboard, Store, Package, ShoppingCart, Users, AlertTriangle, Check, Ban, Banknote, Timer, Boxes, Warehouse, Plus, Pencil, Trash2, Undo2, History, PartyPopper, Wallet, Download } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { formatINR, formatDate, discountPct } from "@/lib/format";
import { useSession } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

type Tab = "dashboard" | "approvals" | "orders" | "products" | "parties" | "returns" | "customers" | "lowstock" | "audit";

const ALL_STATUSES = ["PLACED", "CONFIRMED", "PACKED", "SHIPPED", "DELIVERED", "CANCELLED"];

type AdminRetailer = { id: string; businessName: string; ownerName: string; phone: string; city: string; categorySlugs: string; status: string; productCount: number };
type AdminProduct = { id: string; name: string; partNumber: string; price: number; mrp: number; stock: number; active: boolean; retailer: { businessName: string }; category: { slug: string; name: string } };
type AdminOrder = { id: string; code: string; status: string; total: number; paymentMethod: string; paymentStatus: string; createdAt: string; customer: { name: string | null; phone: string }; address?: { name?: string; line?: string; city?: string; pincode?: string } | null; items: { name: string; qty: number }[] };
type AdminCustomer = { id: string; name: string | null; phone: string; orderCount: number };
type AdminReturn = { id: string; type: string; reason: string; status: string; createdAt: string; orderCode: string; orderTotal: number; user: { name: string | null; phone: string } | null };
type AuditRow = { id: string; actor: string; action: string; detail: string; createdAt: string };
type CatRow = { id: string; name: string; slug: string };

const emptyParty = { businessName: "", ownerName: "", phone: "", city: "", categorySlugs: "chains" };

export default function AdminPage() {
  const { t } = useI18n();
  const { me, loading } = useSession();

  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>("dashboard");

  // data
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [retailers, setRetailers] = useState<AdminRetailer[] | null>(null);
  const [products, setProducts] = useState<AdminProduct[] | null>(null);
  const [orders, setOrders] = useState<AdminOrder[] | null>(null);
  const [customers, setCustomers] = useState<AdminCustomer[] | null>(null);
  const [lowStock, setLowStock] = useState<AdminProduct[] | null>(null);
  const [returns, setReturns] = useState<AdminReturn[] | null>(null);
  const [audit, setAudit] = useState<AuditRow[] | null>(null);
  const [cats, setCats] = useState<CatRow[]>([]);

  // party dialogs
  const [partyOpen, setPartyOpen] = useState(false);
  const [partyForm, setPartyForm] = useState(emptyParty);
  const [partyEditId, setPartyEditId] = useState<string | null>(null);
  const [partyBusy, setPartyBusy] = useState(false);
  const [partyErr, setPartyErr] = useState("");

  // product dialogs
  const [prodOpen, setProdOpen] = useState(false);
  const [prodEditId, setProdEditId] = useState<string | null>(null);
  const [prodForm, setProdForm] = useState({ name: "", partNumber: "", price: "", mrp: "", stock: "10", description: "", retailerId: "", categoryId: "" });
  const [prodBusy, setProdBusy] = useState(false);
  const [prodErr, setProdErr] = useState("");

  const isAdmin = me?.role === "ADMIN";

  const adminLogin = async () => {
    setBusy(true);
    try {
      await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      setStep("otp");
    } finally {
      setBusy(false);
    }
  };

  const adminVerify = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code: otp }),
      });
      const data = await res.json();
      if (data.ok && data.user.role === "ADMIN") {
        useSession.getState().setMe(data.user);
        import("sonner").then(({ toast }) => toast.success(t("auth.loginSuccess")));
      } else {
        import("sonner").then(({ toast }) => toast.error(t("admin.unauthorised")));
      }
    } finally {
      setBusy(false);
    }
  };

  const loadTab = useCallback(
    (which: Tab) => {
      const get = (url: string, setter: (d: unknown) => void) =>
        fetch(url, { cache: "no-store" })
          .then((r) => r.json())
          .then((d) => setter(d))
          .catch(() => {});
      if (which === "dashboard") get("/api/admin/stats", (d) => setStats((d as { stats: Record<string, number> }).stats));
      if (which === "approvals" || which === "parties") get("/api/admin/retailers", (d) => setRetailers((d as { retailers: AdminRetailer[] }).retailers));
      if (which === "products") {
        get("/api/admin/products", (d) => setProducts((d as { products: AdminProduct[] }).products));
        // parties power the "Party (Seller)" dropdown in Add Product — load them here too
        get("/api/admin/retailers", (d) => setRetailers((d as { retailers: AdminRetailer[] }).retailers));
      }
      if (which === "orders") get("/api/admin/orders", (d) => setOrders((d as { orders: AdminOrder[] }).orders));
      if (which === "customers") get("/api/admin/customers", (d) => setCustomers((d as { customers: AdminCustomer[] }).customers));
      if (which === "lowstock") get("/api/admin/low-stock", (d) => setLowStock((d as { products: AdminProduct[] }).products));
      if (which === "returns") get("/api/admin/returns", (d) => setReturns((d as { returns: AdminReturn[] }).returns));
      if (which === "audit") get("/api/admin/audit", (d) => setAudit((d as { audit: AuditRow[] }).audit));
    },
    []
  );

  useEffect(() => {
    if (isAdmin) {
      loadTab(tab);
      fetch("/api/categories", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => setCats((d.categories ?? []).map((c: { id: string; name: string; slug: string }) => ({ id: c.id, name: c.name, slug: c.slug }))))
        .catch(() => {});
    }
  }, [tab, isAdmin, loadTab]);

  // ---- secret login screen (no hints about demo accounts) ----
  if (!loading && !isAdmin) {
    return (
      <div className="mx-auto max-w-sm">
        <div className="rounded-md bg-card p-6 shadow-fk">
          <div className="text-center">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-stone-800 shadow-pop">
              <Shield className="h-8 w-8 text-white" />
            </span>
            <h1 className="mt-3 text-lg font-extrabold">{t("admin.loginTitle")}</h1>
            <p className="text-xs text-muted-foreground">{t("admin.loginSub")}</p>
          </div>
          <div className="mt-6 space-y-3.5">
            {step === "phone" ? (
              <>
                <Input
                  inputMode="numeric"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  placeholder={t("auth.phonePlaceholder")}
                  className="h-12 text-center font-mono"
                />
                <Button className="h-11 w-full font-bold" disabled={busy || phone.length !== 10} onClick={adminLogin}>
                  {t("auth.sendOtp")}
                </Button>
                <p className="rounded-lg bg-muted px-3 py-2 text-center text-[11px] font-medium text-muted-foreground">
                  {t("auth.demoOtp")}
                </p>
              </>
            ) : (
              <>
                <Input
                  inputMode="numeric"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 4))}
                  placeholder="••••"
                  className="h-12 text-center font-mono text-xl tracking-[0.5em]"
                />
                <Button className="h-11 w-full font-bold" disabled={busy || otp.length < 4} onClick={adminVerify}>
                  {t("auth.verifyOtp")}
                </Button>
              </>
            )}
          </div>
        </div>
        <p className="mt-4 text-center text-[11px] text-muted-foreground">KARMA {t("admin.title")}</p>
      </div>
    );
  }

  if (!isAdmin) return <Skeleton className="h-96 rounded-xl" />;

  const tabs: { key: Tab; label: string; icon: typeof Shield }[] = [
    { key: "dashboard", label: t("admin.dashboard"), icon: LayoutDashboard },
    { key: "orders", label: t("admin.allOrders"), icon: ShoppingCart },
    { key: "parties", label: t("admin.parties"), icon: PartyPopper },
    { key: "approvals", label: `${t("admin.approvals")}${stats?.retailersPending ? ` (${stats.retailersPending})` : ""}`, icon: Store },
    { key: "products", label: t("admin.allProducts"), icon: Package },
    { key: "returns", label: `${t("admin.returnsTab")}${stats?.openReturns ? ` (${stats.openReturns})` : ""}`, icon: Undo2 },
    { key: "customers", label: t("admin.allCustomers"), icon: Users },
    { key: "lowstock", label: t("admin.lowStock"), icon: AlertTriangle },
    { key: "audit", label: t("admin.auditTab"), icon: History },
  ];

  const setRetailerStatus = async (id: string, status: string) => {
    const res = await fetch(`/api/admin/retailers/${id}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      import("sonner").then(({ toast }) =>
        toast.success(status === "APPROVED" ? t("admin.approvedToast") : t("admin.blockedToast"))
      );
      loadTab("approvals");
      loadTab("dashboard");
      if (tab === "parties") loadTab("parties");
    }
  };

  const setProductActive = async (id: string, active: boolean) => {
    await fetch(`/api/admin/products/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active }),
    });
    setProducts((prev) => (prev ?? []).map((p) => (p.id === id ? { ...p, active } : p)));
    import("sonner").then(({ toast }) => toast.success(t("common.updated")));
  };

  const forceStatus = async (id: string, status: string) => {
    await fetch(`/api/admin/orders/${id}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    loadTab("orders");
    import("sonner").then(({ toast }) => toast.success(t("common.updated")));
  };

  // ---- party management ----
  const openAddParty = () => {
    setPartyForm(emptyParty);
    setPartyEditId(null);
    setPartyErr("");
    setPartyOpen(true);
  };
  const openEditParty = (r: AdminRetailer) => {
    setPartyForm({ businessName: r.businessName, ownerName: r.ownerName, phone: r.phone, city: r.city, categorySlugs: r.categorySlugs });
    setPartyEditId(r.id);
    setPartyErr("");
    setPartyOpen(true);
  };
  const saveParty = async () => {
    setPartyBusy(true);
    setPartyErr("");
    try {
      const url = partyEditId ? `/api/admin/retailers/${partyEditId}` : "/api/admin/retailers";
      const res = await fetch(url, {
        method: partyEditId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(partyEditId ? { businessName: partyForm.businessName, ownerName: partyForm.ownerName, city: partyForm.city, categorySlugs: partyForm.categorySlugs } : partyForm),
      });
      const data = await res.json();
      if (data.ok) {
        setPartyOpen(false);
        import("sonner").then(({ toast }) => toast.success(partyEditId ? t("common.updated") : t("admin.partyAdded")));
        loadTab("parties");
        loadTab("dashboard");
      } else {
        setPartyErr(data.error === "PHONE_EXISTS" ? t("admin.partyPhoneExists") : t("admin.partyFields"));
      }
    } finally {
      setPartyBusy(false);
    }
  };
  const removeParty = async (id: string) => {
    const res = await fetch(`/api/admin/retailers/${id}`, { method: "DELETE" });
    if (res.ok) {
      import("sonner").then(({ toast }) => toast.success(t("admin.partyRemoved")));
      loadTab("parties");
      loadTab("dashboard");
      loadTab("products");
    }
  };

  // ---- product management ----
  const openAddProduct = () => {
    setProdForm({ name: "", partNumber: "", price: "", mrp: "", stock: "10", description: "", retailerId: retailers?.[0]?.id ?? "", categoryId: cats[0]?.id ?? "" });
    setProdEditId(null);
    setProdErr("");
    setProdOpen(true);
  };
  const openEditProduct = (p: AdminProduct) => {
    setProdForm({ name: p.name, partNumber: p.partNumber, price: String(p.price), mrp: String(p.mrp), stock: String(p.stock), description: "", retailerId: "", categoryId: "" });
    setProdEditId(p.id);
    setProdErr("");
    setProdOpen(true);
  };
  const saveProduct = async () => {
    setProdBusy(true);
    setProdErr("");
    try {
      const url = prodEditId ? `/api/admin/products/${prodEditId}` : "/api/admin/products";
      const payload = prodEditId
        ? { name: prodForm.name, partNumber: prodForm.partNumber, price: Number(prodForm.price), mrp: Number(prodForm.mrp), stock: Number(prodForm.stock) }
        : {
            name: prodForm.name,
            partNumber: prodForm.partNumber,
            price: Number(prodForm.price),
            mrp: Number(prodForm.mrp) || Number(prodForm.price),
            stock: Number(prodForm.stock),
            description: prodForm.description,
            retailerId: prodForm.retailerId,
            categoryId: prodForm.categoryId,
          };
      const res = await fetch(url, {
        method: prodEditId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.ok) {
        setProdOpen(false);
        import("sonner").then(({ toast }) => toast.success(prodEditId ? t("common.updated") : t("admin.productAdded")));
        loadTab("products");
        loadTab("dashboard");
      } else {
        setProdErr(t("admin.productFields"));
      }
    } finally {
      setProdBusy(false);
    }
  };
  const removeProduct = async (id: string) => {
    const res = await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
    if (res.ok) {
      import("sonner").then(({ toast }) => toast.success(t("admin.productRemoved")));
      loadTab("products");
      loadTab("dashboard");
    }
  };

  // ---- returns ----
  const updateReturn = async (id: string, status: "APPROVED" | "REJECTED") => {
    const res = await fetch("/api/admin/returns", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      import("sonner").then(({ toast }) => toast.success(t("common.updated")));
      loadTab("returns");
      loadTab("dashboard");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-xl bg-stone-900 p-4 text-white shadow-fk">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-white/10">
          <Shield className="h-6 w-6" />
        </span>
        <div className="flex-1">
          <h1 className="text-base font-bold">{t("admin.dashboard")}</h1>
          <p className="text-[11px] text-white/60">{t("admin.title")}</p>
        </div>
      </div>

      {/* tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {tabs.map((tb) => {
          const Icon = tb.icon;
          return (
            <button
              key={tb.key}
              onClick={() => setTab(tb.key)}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold",
                tab === tb.key ? "border-stone-900 bg-stone-900 text-white" : "bg-card hover:bg-muted"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {tb.label}
            </button>
          );
        })}
      </div>

      {/* DASHBOARD */}
      {tab === "dashboard" && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {stats === null ? (
            Array.from({ length: 9 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)
          ) : (
            <>
              <Stat label={t("admin.revenue")} value={formatINR(stats.revenue)} icon={Banknote} />
              <Stat label={t("admin.orders")} value={String(stats.orders)} icon={ShoppingCart} />
              <Stat label={t("admin.customers")} value={String(stats.customers)} icon={Users} />
              <Stat label={t("admin.products")} value={String(stats.products)} icon={Boxes} />
              <Stat label={t("admin.parties")} value={String(stats.retailersApproved)} icon={PartyPopper} />
              <Stat label={t("admin.approvals")} value={String(stats.retailersPending)} icon={Timer} warn={stats.retailersPending > 0} />
              <Stat label={t("admin.pendingPayments")} value={String(stats.pendingPayments)} icon={Wallet} warn={stats.pendingPayments > 0} />
              <Stat label={t("admin.returnsTab")} value={String(stats.openReturns)} icon={Undo2} warn={stats.openReturns > 0} />
              <Stat label={t("admin.lowStock")} value={String(stats.lowStock)} icon={Warehouse} warn={stats.lowStock > 0} />
            </>
          )}
        </div>
      )}

      {/* APPROVALS */}
      {tab === "approvals" && (
        <div className="space-y-2.5">
          {retailers === null ? (
            <Skeleton className="h-40 rounded-xl" />
          ) : retailers.filter((r) => r.status === "PENDING").length === 0 ? (
            <div className="rounded-md bg-card py-12 text-center text-sm text-muted-foreground">{t("admin.noPending")}</div>
          ) : (
            retailers
              .filter((r) => r.status === "PENDING")
              .map((r) => (
                <div key={r.id} className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <p className="text-sm font-bold">{r.businessName}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {r.ownerName} · +91 {r.phone} · {r.city} · {t("cat.allCategories")}: {r.categorySlugs.split(",").length}
                  </p>
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" className="h-9 gap-1 bg-fk-blue font-bold text-white hover:bg-fk-blue-dark" onClick={() => setRetailerStatus(r.id, "APPROVED")}>
                      <Check className="h-4 w-4" /> {t("admin.approve")}
                    </Button>
                    <Button size="sm" variant="outline" className="h-9 gap-1 border-red-200 font-bold text-red-600 hover:bg-red-50" onClick={() => setRetailerStatus(r.id, "BLOCKED")}>
                      <Ban className="h-4 w-4" /> {t("admin.block")}
                    </Button>
                  </div>
                </div>
              ))
          )}
        </div>
      )}

      {/* ORDERS */}
      {tab === "orders" && (
        <div className="space-y-2.5">
          {orders !== null && orders.length > 0 && (
            <div className="flex justify-end">
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs font-bold"
                onClick={() => {
                  const head = "code,date,customer,phone,payment,paymentStatus,status,total,items,address";
                  const rows = orders.map((o) =>
                    [
                      o.code,
                      new Date(o.createdAt).toISOString().slice(0, 16).replace("T", " "),
                      o.customer?.name ?? "",
                      o.customer?.phone ?? "",
                      o.paymentMethod,
                      o.paymentStatus,
                      o.status,
                      o.total,
                      `"${o.items.map((i) => `${i.name} x${i.qty}`).join(", ").replaceAll('"', "'")}"`,
                      o.address ? `"${[o.address.line, o.address.city, o.address.state, o.address.pincode].filter(Boolean).join(", ").replaceAll('"', "'")}"` : "",
                    ].join(","),
                  );
                  const blob = new Blob(["\uFEFF" + [head, ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(blob);
                  a.download = `karma-orders-${new Date().toISOString().slice(0, 10)}.csv`;
                  a.click();
                  URL.revokeObjectURL(a.href);
                }}
              >
                <Download className="h-3.5 w-3.5" /> {t("admin.exportCsv", { n: orders.length })}
              </Button>
            </div>
          )}
          {orders === null ? (
            <Skeleton className="h-64 rounded-xl" />
          ) : (
            orders.map((o) => (
              <div key={o.id} className="rounded-md bg-card p-3.5 shadow-fk">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold">{o.code}</span>
                  <Select value={o.status} onValueChange={(v) => forceStatus(o.id, v)}>
                    <SelectTrigger className="h-8 w-[130px] text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {ALL_STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>{t(`orders.status.${s}`)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {o.customer?.name} · +91 {o.customer?.phone} · {formatDate(o.createdAt)} · {o.paymentMethod} · {o.paymentStatus === "PAID" ? "✓ PAID" : o.paymentMethod === "COD" ? "COD" : "PENDING"}
                </p>
                {o.address?.line && (
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    📍 {o.address.line}, {o.address.city} — {o.address.pincode}
                  </p>
                )}
                <p className="mt-1 text-xs">{o.items.map((i) => `${i.name} ×${i.qty}`).join(", ")}</p>
                <p className="mt-1 text-sm font-bold">{formatINR(o.total)}</p>
              </div>
            ))
          )}
        </div>
      )}

      {/* PARTIES (sellers) */}
      {tab === "parties" && (
        <div className="space-y-2.5">
          <Button className="h-10 w-full gap-1.5 bg-fk-blue font-bold text-white hover:bg-fk-blue-dark" onClick={openAddParty}>
            <Plus className="h-4 w-4" /> {t("admin.addParty")}
          </Button>
          {retailers === null ? (
            <Skeleton className="h-64 rounded-xl" />
          ) : (
            retailers.map((r) => (
              <div key={r.id} className="rounded-md bg-card p-3.5 shadow-fk">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{r.businessName}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {r.ownerName} · +91 {r.phone} · {r.city} · {r.productCount} {t("admin.products")}
                    </p>
                    <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{r.categorySlugs}</p>
                  </div>
                  <StatusChip status={r.status} />
                </div>
                <div className="mt-2.5 flex gap-2">
                  <Button size="sm" variant="outline" className="h-8 gap-1 text-xs font-bold" onClick={() => openEditParty(r)}>
                    <Pencil className="h-3 w-3" /> {t("common.edit")}
                  </Button>
                  {r.status !== "APPROVED" && (
                    <Button size="sm" className="h-8 gap-1 border-transparent bg-fk-blue text-xs font-bold text-white hover:bg-fk-blue-dark" onClick={() => setRetailerStatus(r.id, "APPROVED")}>
                      <Check className="h-3.5 w-3.5" /> {t("admin.approve")}
                    </Button>
                  )}
                  {r.status !== "BLOCKED" ? (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button size="sm" variant="outline" className="h-8 gap-1 border-red-200 text-xs font-bold text-red-600 hover:bg-red-50">
                          <Trash2 className="h-3 w-3" /> {t("common.delete")}
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent className="max-w-sm rounded-2xl">
                        <AlertDialogHeader>
                          <AlertDialogTitle>{t("admin.removePartyTitle", { name: r.businessName })}</AlertDialogTitle>
                          <AlertDialogDescription>{t("admin.removePartyBody")}</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
                          <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={() => removeParty(r.id)}>
                            {t("common.yes")}
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  ) : (
                    <Button size="sm" variant="outline" className="h-8 gap-1 text-xs font-bold" onClick={() => setRetailerStatus(r.id, "APPROVED")}>
                      <Check className="h-3.5 w-3.5" /> {t("admin.restore")}
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* PRODUCTS */}
      {tab === "products" && (
        <div className="space-y-2">
          <Button className="h-10 w-full gap-1.5 bg-fk-blue font-bold text-white hover:bg-fk-blue-dark" onClick={openAddProduct}>
            <Plus className="h-4 w-4" /> {t("admin.addProduct")}
          </Button>
          {products === null ? (
            <Skeleton className="h-64 rounded-xl" />
          ) : (
            products.map((p) => (
              <div key={p.id} className="flex items-center gap-3 rounded-md bg-card p-3 shadow-fk">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{p.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {p.retailer?.businessName} · {formatINR(p.price)} ({t("common.off", { n: discountPct(p.price, p.mrp) })}) · {t("admin.stock")}: {p.stock}
                  </p>
                </div>
                <Button size="sm" variant="outline" className="h-8 w-8 p-0" aria-label={t("common.edit")} onClick={() => openEditProduct(p)}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant={p.active ? "outline" : "default"} className="h-8 text-xs" onClick={() => setProductActive(p.id, !p.active)}>
                  {p.active ? t("common.disable") : t("common.enable")}
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button size="sm" variant="outline" className="h-8 w-8 border-red-200 p-0 text-red-600 hover:bg-red-50" aria-label={t("common.delete")}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="max-w-sm rounded-2xl">
                    <AlertDialogHeader>
                      <AlertDialogTitle>{t("admin.removeProductTitle", { name: p.name })}</AlertDialogTitle>
                      <AlertDialogDescription>{t("admin.removeProductBody")}</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
                      <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={() => removeProduct(p.id)}>
                        {t("common.yes")}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            ))
          )}
        </div>
      )}

      {/* RETURNS */}
      {tab === "returns" && (
        <div className="space-y-2.5">
          {returns === null ? (
            <Skeleton className="h-40 rounded-xl" />
          ) : returns.length === 0 ? (
            <div className="rounded-md bg-card py-12 text-center text-sm text-muted-foreground">✓ {t("common.ok")}</div>
          ) : (
            returns.map((r) => (
              <div key={r.id} className={cn("rounded-md p-3.5 shadow-fk", r.status === "OPEN" ? "border border-amber-200 bg-amber-50/60 bg-card" : "bg-card")}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold">{r.orderCode}</span>
                  <span className={cn("rounded-full px-2.5 py-1 text-[10px] font-bold", r.type === "REPLACE" ? "bg-blue-100 text-blue-700" : "bg-purple-100 text-purple-700")}>
                    {r.type}
                  </span>
                </div>
                <p className="mt-1 text-xs">
                  <span className="font-semibold">{r.user?.name ?? "—"} · +91 {r.user?.phone}</span>
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">“{r.reason}”</p>
                {r.status === "OPEN" ? (
                  <div className="mt-2.5 flex gap-2">
                    <Button size="sm" className="h-8 gap-1 bg-green-600 text-xs font-bold text-white hover:bg-green-700" onClick={() => updateReturn(r.id, "APPROVED")}>
                      <Check className="h-3.5 w-3.5" /> {t("returns.approve")}
                    </Button>
                    <Button size="sm" variant="outline" className="h-8 gap-1 border-red-200 text-xs font-bold text-red-600 hover:bg-red-50" onClick={() => updateReturn(r.id, "REJECTED")}>
                      <Ban className="h-3.5 w-3.5" /> {t("returns.reject")}
                    </Button>
                  </div>
                ) : (
                  <p className={cn("mt-2 text-xs font-bold", r.status === "APPROVED" ? "text-green-700" : "text-red-600")}>
                    {r.status}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* CUSTOMERS */}
      {tab === "customers" && (
        <div className="overflow-hidden rounded-md bg-card shadow-fk">
          {customers === null ? (
            <Skeleton className="h-40" />
          ) : customers.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">—</p>
          ) : (
            customers.map((c) => (
              <div key={c.id} className="flex items-center gap-3 border-b p-3.5 last:border-0">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-secondary text-sm font-bold text-secondary-foreground">
                  {(c.name ?? "U").slice(0, 1)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{c.name ?? "—"}</p>
                  <p className="font-mono text-[11px] text-muted-foreground">+91 {c.phone}</p>
                </div>
                <span className="text-xs font-bold">{c.orderCount} {t("admin.orders")}</span>
              </div>
            ))
          )}
        </div>
      )}

      {/* LOW STOCK */}
      {tab === "lowstock" && (
        <div className="space-y-2">
          <p className="px-1 text-xs text-muted-foreground">{t("admin.lowStockSub")}</p>
          {lowStock === null ? (
            <Skeleton className="h-40 rounded-xl" />
          ) : lowStock.length === 0 ? (
            <div className="rounded-md bg-card py-10 text-center text-sm text-muted-foreground">✓ {t("common.ok")}</div>
          ) : (
            lowStock.map((p) => (
              <div key={p.id} className="flex items-center gap-3 rounded-xl border border-red-100 bg-red-50/60 p-3.5">
                <AlertTriangle className="h-5 w-5 shrink-0 text-red-500" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{p.name}</p>
                  <p className="text-[11px] text-muted-foreground">{p.retailer?.businessName} · {p.partNumber}</p>
                </div>
                <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold", p.stock <= 2 ? "bg-red-600 text-white" : "bg-red-100 text-red-700")}>
                  {t("admin.stock")}: {p.stock}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* AUDIT */}
      {tab === "audit" && (
        <div className="overflow-hidden rounded-md bg-card shadow-fk">
          {audit === null ? (
            <Skeleton className="h-40" />
          ) : audit.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">{t("admin.auditEmpty")}</p>
          ) : (
            audit.map((a) => (
              <div key={a.id} className="flex items-start gap-3 border-b p-3.5 last:border-0">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-secondary">
                  <History className="h-4 w-4 text-fk-blue" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold">
                    {a.action} <span className="font-mono text-[10px] font-medium text-muted-foreground">· +91 {a.actor}</span>
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">{a.detail}</p>
                </div>
                <span className="shrink-0 text-[10px] text-muted-foreground">{formatDate(a.createdAt)}</span>
              </div>
            ))
          )}
        </div>
      )}

      {/* PARTY DIALOG */}
      <Dialog open={partyOpen} onOpenChange={setPartyOpen}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle>{partyEditId ? t("admin.editParty") : t("admin.addParty")}</DialogTitle>
            <DialogDescription className="text-xs">{t("admin.partyDialogSub")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label>{t("admin.partyBusiness")}</Label><Input value={partyForm.businessName} onChange={(e) => setPartyForm({ ...partyForm, businessName: e.target.value })} placeholder="Sharma Auto Parts" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>{t("admin.partyOwner")}</Label><Input value={partyForm.ownerName} onChange={(e) => setPartyForm({ ...partyForm, ownerName: e.target.value })} placeholder="Ramesh Sharma" /></div>
              <div className="space-y-1"><Label>{t("admin.partyPhone")}</Label>
                <Input inputMode="numeric" value={partyForm.phone} disabled={!!partyEditId}
                  onChange={(e) => setPartyForm({ ...partyForm, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })}
                  placeholder="98xxxxxxxx" className="font-mono" />
              </div>
            </div>
            <div className="space-y-1"><Label>{t("admin.partyCity")}</Label><Input value={partyForm.city} onChange={(e) => setPartyForm({ ...partyForm, city: e.target.value })} placeholder="Ahmedabad" /></div>
            <div className="space-y-1.5">
              <Label>{t("admin.partyCategories")}</Label>
              <div className="flex flex-wrap gap-1.5">
                {cats.map((c) => {
                  const on = partyForm.categorySlugs.split(",").filter(Boolean).includes(c.slug);
                  return (
                    <button
                      key={c.slug}
                      onClick={() => {
                        const list = partyForm.categorySlugs.split(",").filter(Boolean);
                        const next = on ? list.filter((s) => s !== c.slug) : [...list, c.slug];
                        setPartyForm({ ...partyForm, categorySlugs: next.join(",") || "" });
                      }}
                      className={cn("rounded-full border px-2.5 py-1 text-[11px] font-bold", on ? "border-fk-blue bg-fk-blue/10 text-fk-blue" : "text-muted-foreground hover:bg-muted")}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </div>
            {partyErr && <p className="text-xs font-semibold text-red-600">{partyErr}</p>}
            <Button className="h-11 w-full font-bold" disabled={partyBusy || !partyForm.businessName || !partyForm.ownerName || !partyForm.city || (!partyEditId && partyForm.phone.length !== 10)} onClick={saveParty}>
              {partyBusy ? t("common.loading") : partyEditId ? t("common.save") : t("admin.addParty")}
            </Button>
            <p className="text-center text-[10px] text-muted-foreground">{t("admin.partyLoginNote")}</p>
          </div>
        </DialogContent>
      </Dialog>

      {/* PRODUCT DIALOG */}
      <Dialog open={prodOpen} onOpenChange={setProdOpen}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle>{prodEditId ? t("admin.editProduct") : t("admin.addProduct")}</DialogTitle>
            <DialogDescription className="text-xs">{prodEditId ? t("admin.editProductSub") : t("admin.productDialogSub")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label>{t("admin.productName")}</Label><Input value={prodForm.name} onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })} placeholder="Clutch Plate Set — Splendor" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>{t("admin.productPart")}</Label><Input value={prodForm.partNumber} disabled={!!prodEditId} onChange={(e) => setProdForm({ ...prodForm, partNumber: e.target.value })} placeholder="KP-CL-1042" className="font-mono" /></div>
              <div className="space-y-1"><Label>{t("admin.productStock")}</Label><Input inputMode="numeric" value={prodForm.stock} onChange={(e) => setProdForm({ ...prodForm, stock: e.target.value.replace(/\D/g, "") })} className="font-mono" /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label>{t("admin.productPrice")}</Label><Input inputMode="numeric" value={prodForm.price} onChange={(e) => setProdForm({ ...prodForm, price: e.target.value.replace(/\D/g, "") })} placeholder="499" className="font-mono" /></div>
              <div className="space-y-1"><Label>MRP</Label><Input inputMode="numeric" value={prodForm.mrp} onChange={(e) => setProdForm({ ...prodForm, mrp: e.target.value.replace(/\D/g, "") })} placeholder="699" className="font-mono" /></div>
            </div>
            {!prodEditId && (
              <>
                <div className="space-y-1">
                  <Label>{t("admin.productParty")}</Label>
                  <Select value={prodForm.retailerId} onValueChange={(v) => setProdForm({ ...prodForm, retailerId: v })}>
                    <SelectTrigger className="h-10"><SelectValue placeholder={t("admin.productParty")} /></SelectTrigger>
                    <SelectContent>
                      {(retailers ?? []).filter((r) => r.status !== "BLOCKED").map((r) => (
                        <SelectItem key={r.id} value={r.id}>{r.businessName}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>{t("admin.productCategory")}</Label>
                  <Select value={prodForm.categoryId} onValueChange={(v) => setProdForm({ ...prodForm, categoryId: v })}>
                    <SelectTrigger className="h-10"><SelectValue placeholder={t("admin.productCategory")} /></SelectTrigger>
                    <SelectContent>
                      {cats.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1"><Label>{t("admin.productDesc")}</Label><Textarea rows={2} value={prodForm.description} onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })} /></div>
              </>
            )}
            {prodErr && <p className="text-xs font-semibold text-red-600">{prodErr}</p>}
            <Button className="h-11 w-full font-bold" disabled={prodBusy || !prodForm.name || !prodForm.price || (!prodEditId && (!prodForm.retailerId || !prodForm.categoryId))} onClick={saveProduct}>
              {prodBusy ? t("common.loading") : prodEditId ? t("common.save") : t("admin.addProduct")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Stat({ label, value, icon: Icon, warn }: { label: string; value: string; icon?: typeof Package; warn?: boolean }) {
  return (
    <div className={cn("rounded-xl border bg-white p-3.5 shadow-fk", warn && "border-red-200 bg-red-50/60")}>
      <div className="flex items-center gap-2">
        {Icon && (
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-accent text-fk-blue">
            <Icon className="h-3.5 w-3.5" />
          </span>
        )}
        <p className="truncate text-[11px] font-medium text-muted-foreground">{label}</p>
      </div>
      <p className="mt-1 text-lg font-extrabold">{value}</p>
    </div>
  );
}

function StatusChip({ status }: { status: string }) {
  const map: Record<string, string> = {
    APPROVED: "bg-green-100 text-green-700",
    PENDING: "bg-amber-100 text-amber-700",
    BLOCKED: "bg-red-100 text-red-700",
  };
  return <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold", map[status])}>{status}</span>;
}
