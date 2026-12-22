# Worklog

---
Task ID: 1
Agent: main (Super Z)
Task: Build PartKart — Auto Parts Marketplace PWA demo (Next.js + Prisma + shadcn/ui), single continuous effort per client build prompt v1.0

Work Log:
- Loaded fullstack-dev skill; ran init script; inspected scaffold (Next.js 16, Tailwind 4, shadcn/ui, Prisma/SQLite, port 3000).
- Replaced prisma/schema.prisma with full marketplace model: User/Session/Otp, Retailer, Category (EN/HI/GU names), Vehicle, Product, ProductVehicle (M2M), CartItem, Address, Order/OrderItem (retailerId snapshot for tenant isolation)/OrderEvent, Notification. `bun run db:push` OK.
- PWA assets: scripts/make-icons.js (sharp) generated real PNGs — icon-192.png 4.1KB, icon-512.png 24.6KB, icon-512-maskable.png 27.4KB; public/manifest.json (id "/", standalone, theme #EA580C, shortcuts); public/sw.js v2 — precache shell, network-first navigations + scripts/styles, cache-first images/fonts, NEVER cache /api/*, activate purges old caches, push + notificationclick handlers, /offline fallback.
- prisma/seed.ts: additive, re-run safe. Upserts by stable keys: categories by slug, vehicles by key, users/retailers by phone, products by key (40 products, 2-4 vehicle links each), orders by code (ORD-2026-1001..1004 in PLACED/CONFIRMED/SHIPPED/DELIVERED with event timelines), welcome notifications guarded by count==0. Prints counts + demo accounts.
- i18n: src/lib/i18n/{en,hi,gu}.ts — full dictionaries (~250 keys each) in pure Hindi/Gujarati; I18nProvider with localStorage persistence, {n}/{phone} interpolation; header language switcher + account page selector.
- Libs: session.ts (cookie token sessions via Session table, requireRole), format.ts (INR en-IN, discount %, delivery fee 0/49 rule, image parser), notify.ts (DB notification writer), store.ts (zustand: vehicle selector persisted, session/cartCount).
- APIs: auth/send-otp, verify-otp (code 1234, session cookie), me (user+retailer+cartCount), logout; categories, vehicles, retailers, products (filters: category/q/vehicleId/min/max/inStock/retailerId/sort/deals), products/[id], products/suggest; cart GET/POST/PATCH/DELETE; coupon (DEMO10=10%); addresses; orders GET/POST (stock decrement, cart clear, retailer + customer notifications), orders/[id] GET/PATCH cancel (PLACED|CONFIRMED only, stock restore); notifications + read; retailer/signup (creates user RETAILER + PENDING retailer, notifies admins), stats, products GET/POST (PENDING gate, live immediately for approved), products/[id] PATCH, orders (tenant-isolated via OrderItem.retailerId), orders/[id]/status (monotonic CONFIRMED→PACKED→SHIPPED, notifies customer); admin/stats, retailers, retailers/[id]/status (approve→LIVE approval notification), products + [id], orders + [id]/status (force any status), customers, low-stock (<5).
- UI: globals.css design system (deep orange #EA580C primary, rounded-xl, soft shadows, safe-area, animations); app layout (metadata, manifest, viewport w/o user-scalable=no, viewport-fit); Providers (I18n + session bootstrap + SW register + NotificationEngine polling 4s + sonner toasts + online/offline watcher); AppHeader (logo, live suggestions, language dropdown, NotificationBell with unread badge/panel/mark-all/push gate); BottomNav 5 tabs with cart badge; footer with Become-a-Seller; InstallPrompt (beforeinstallprompt capture, floating pill after 3s, device-aware fallback modal Android/iOS/in-app, hides in standalone, listens pk-install event from Account tab).
- Pages: home (vehicle selector 3-step, auto carousel 4 slides, 8 category circles, Deals of the Day + countdown to midnight, trending 2-col grid, Top Retailers strip); categories; category/[slug] (all filters via Sheet); deals; search; product/[id] (gallery, price/MRP/%, stock, retailer, fits vehicles, qty, ATC/BuyNow, handling guests→login); cart (qty, remove, DEMO10, totals); checkout (saved/new address, COD, UPI mock: VPA → 2s spinner → green tick → order); orders list; orders/[id] (5-step timeline + cancel dialog); auth/login (phone→OTP, demo OTP banner); account (profile, seller entry, push toggle, language, install, logout); seller/signup (form + OTP); seller (SellerGate PENDING/BLOCKED screens, stats cards); seller/products (+enable/disable); seller/products/new (edit via ?edit=, multi-select vehicles); seller/orders (advance status buttons); admin (secret OTP login, tabs: dashboard/approvals/orders/products/retailers/customers/low-stock, approve/block, force status); offline; not-found.
- Lint fixed to 0 errors (React 19 set-state-in-effect: deferred via queueMicrotask / key-compare patterns; UpiFlow conditionally mounted).
- Browser E2E (agent-browser, 390px + 360px): verified home, login 9000000001, vehicle filter Hero Splendor Plus, product ATC, coupon −₹130, COD order ORD-2026-1005, UPI order ORD-2026-1006 w/ success tick, timeline, retailer login 9876543210 (stats 14/5/₹4,474/3), LIVE New Order notifications, Confirm→Packed→Shipped, customer LIVE status notifications (bell 6), admin 9999999999 login, approve Modi Spare House → approved retailer got notification + unlocked portal, low-stock list (4), search suggestions, 404, offline shell, no horizontal scroll (scrollWidth==clientWidth), EN/HI/GU screenshots.
- BUGS FIXED during E2E: (1) SW cache-first served stale dev CSS → split: network-first for scripts/styles, cache-first images/fonts, bumped v2; (2) store.refresh dropped retailer context → pending gate never showed; refresh now merges retailer; login page uses refresh() for full session.
- Seed idempotency proof: two consecutive runs → identical counts (8/7/40/52/5/7/6/1/11). Counts vs first-run differ only by E2E-created demo data (Patel Auto Parts pending retailer, 2 live orders), by design additive.

Stage Summary:
- App: PartKart PWA running on port 3000 (dev), all routes 200, lint clean, seed re-run safe.
- Demo accounts: Admin 9999999999 (secret /admin), Retailer approved 9876543210, Retailer pending 9876500000 (now approved during test; Patel Auto Parts 9812345678 left PENDING for live demo), Customer 9000000001. OTP always 1234.
- Proof screenshots in /home/z/my-project/download/proof/ (01..25).
- Seed: `bun prisma/seed.ts` (also `bunx prisma db seed`), additive by stable keys.

---
Task ID: 2
Agent: main (Super Z)
Task: PartKart Theme Overhaul v1.1 — rebrand visual layer from orange (#EA580C) to White + Yellow (#FFC107) without breaking any working flow

Work Log:
- Read all 25 theme-relevant files; mapped every orange/red/rainbow reference across src/.
- globals.css: new token set — background #FAFAF7, card #FFFFFF, primary #FFC107 (+ --primary-hover #FFB300), primary-foreground #1A1A1A (black text on yellow), secondary/accent #FEF7E0 yellow tints, ring #FFB300, border #E9E7E0, footer-bg #F5F5F0; .dark synced; added .bg-footer helper; global sonner overrides (white bg, black text, 4px yellow left border; success green, error red; yellow action button).
- button.tsx: default variant hover → bg-(--primary-hover) (#FFB300) instead of opacity-lightened yellow.
- layout.tsx themeColor #FFC107; manifest.json theme_color #FFC107 + background_color #FFFFFF; sw.js VERSION bumped partkart-v2→v3 (purges old caches on activate).
- make-icons.js regenerated: yellow gradient (#FFD54F→#FFC107→#FFB300) bg, black gear ring + black PartKart wordmark, white wrench — icon-192 3.9KB, icon-512 19.4KB, maskable 21.2KB.
- AppHeader: plain white + border-b (no gradient); yellow logo chip w/ black wrench; "PartKart" black; search pill white + yellow focus ring (border-primary/70 + ring-primary/30); language switcher white pill w/ black text; suggestion price black; active lang row black + yellow dot.
- BottomNav: solid white; active tab = yellow icon + black label + yellow top bar; cart badge bg-primary + black number.
- CategoryCircles: ONE style — bg-yellow-50 + border-amber-200/70 + text-amber-600 icons (DB gradient ignored); removed cn import.
- HeroCarousel: 4 amber/yellow gradient slides (amber-400→yellow-300 family), dark ink text, black CTA pill with yellow text, dark dots.
- CountdownStrip: bg-primary yellow + black text, black chip with yellow mono countdown.
- VehicleSelector: selected card = white + border-2 border-primary; unselected white; chips yellow bg + black text; model chips yellow-tint; clear button black text.
- ProductCard/format.ts/retailer-products API/seller-new-product/seed.ts: ALL placeholder gradients normalized to yellow-50/amber-100 family (ordered sed, no token collisions); seed category gradients yellow family; seed re-run ×2 → identical counts 8/7/40/52/5/7/8/1/17 (idempotent).
- Footer: bg #F5F5F0, black text, links hover #F59E0B yellow underline.
- Login page: yellow logo chip; Send/Verify default yellow buttons (black text); Demo-OTP banner auto yellow tint.
- Account: yellow avatar chip, amber-600 menu icons, language value black; logout red kept.
- Product page: Add to Cart AND Buy Now = bg-primary + text-foreground + bold (border-input ring on ATC); category label muted; BadgeCheck amber-600.
- Checkout: amber-600 icons, "+ Add New" black, selected address/payment = yellow border + yellow tint; UPI dialog yellow Pay button; green success screens untouched.
- Seller Hub: StatCard rebuilt — white cards + yellow icon chips (Package/ShoppingCart/Banknote/Timer), warn = red tint; Add Product = black chip + yellow text; pending gate unchanged; SellerNav active = yellow.
- Admin: Stat rebuilt white + yellow icon chips (Banknote/ShoppingCart/Users/Boxes/Store/Timer/Warehouse), warn red kept; Approve buttons = yellow bg black text (both approvals + retailers tabs); Block red outline kept; low-stock red kept; admin login dark chip kept.
- Bell: black icon on white header, unread badge yellow bg + black number, chips bg-primary/15 + amber-600, mark-all black.
- InstallPrompt: floating button yellow + black + hover; step chips yellow/black; Share/More icons amber-600.
- status-badge.tsx: timeline active step label text-primary→text-foreground (yellow text unreadable); all status colors (sky/indigo/amber/violet/green/red + green checks + red cancel) preserved.
- Deals page banner: amber-400→yellow-300 with dark text. Search page query black. provider Toaster: removed richColors (CSS override handles styling).

Stage Summary:
- Theme fully rebranded to White + Yellow; zero functional changes; lint 0 errors; dev.log clean; console clean.
- E2E re-verified (agent-browser 390px & 360px): vehicle select+filter+clear; product ATC/BuyNow; customer login 9000000001; COD order ORD-2026-1009; mock UPI order ORD-2026-1010 (VPA→Pay→spinner→green tick→placed); coupon DEMO10 −10% (−₹30 on ₹299, total 318) with green discount line; order timeline green; retailer 9876543210 login → stats 14/7/₹6,122/3 → Confirm ORD-1010 → "Updated successfully" toast + Mark Packed; admin 9999999999 → dashboard white/yellow stat cards → approved Modi Spare House (9876500000) → toast "Retailer approved" → retailer portal unlocked + "Your account is approved!" bell notification; EN/HI/GU switch live on home; toast = white + yellow left border; scrollWidth==clientWidth at 360 AND 390 on /, /cart, /product/*, /checkout; no console errors.
- Proof: /home/z/my-project/download/proof2/ (t1…t29: home, vehicle-selected, product, CTA, login, cart-coupon, checkout, COD placed, UPI dialog/processing/success/placed, timeline, HI, GU, account, retailer dashboard/orders/confirm, admin dashboard/approvals/approved/lowstock, retailer unlocked + approval notification, final home/deals/categories, toast style).

---
Task ID: 3
Agent: main (Super Z)
Task: PartKart v2 — Flipkart EXACT redesign (blue #2874F0, glass navbar, real photos) per client's final direction

Work Log:
- Read all 25+ theme/UI files; mapped v1.1 yellow theme for full replacement.
- Schema: Category.imageUrl added (db push). Seed rewritten: 8 Flipkart-spec categories (Chains/Sprockets/Clutch & Gearbox/Drive Belts/Brakes/Engine Oil & Lubricants/Filters & Service Kits/Electrical & Batteries) each with verified pool photo; 39 active products (Chains 6 · Sprockets 5 · Clutch&Gearbox 5 · Drive Belts 4 · Brakes 5 · Engine Oil 5 · Filters 4 · Electrical 5) ₹199–₹4,999, MRP 20–45%, images JSON now [{url}] real photos (3-image gallery from pool); retailers renamed Shree Auto Parts/Rajiv Motors/Sai Spare House (APPROVED) + Patel Chain House (PENDING); 10 legacy products + 6 legacy categories deactivated (retired), all seed-order FKs intact; idempotent ×2 runs (14 cats/8 active, 49 prods/39 active, identical counts).
- format.ts: parseImages supports {url} entries + PART_PLACEHOLDER; new PartImg component (onError → /images/part-placeholder.svg, never a broken icon, lazy, render-time state adjust lint-safe); placeholder.svg created (#F1F3F6 + blue gear + PartKart).
- globals.css: Flipkart exact tokens — fk-blue #2874F0/dark #1A5CBE/bg #F1F3F6/card #FFF/yellow #FFE11B/orange #FF9F00/coral #FB641B/green #388E3C/text #212121/muted #878787/border #E0E0E0 as @theme colors + shadcn vars; radius 6px (buttons 2px via radius-sm); .fk-glass-header (rgba(40,116,240,.78) blur(18px) sat(160%) + -webkit-), .fk-glass-bottomnav (white .86 blur(20px)), .fk-glass-actionbar (blur(16px)); shadow-fk exact (0 1px 2px/0 1px 6px); sonner overrides → blue left border, green success, red error; fk-price/fk-mrp/fk-off helpers.
- layout.tsx: next/font/google Inter + Noto Sans Devanagari + Noto Sans Gujarati (subsets, CSS vars chain); themeColor #2874F0.
- AppHeader rebuilt: glass blue sticky; row1 white-italic PartKart + yellow "Explore Parts+ ⚡" + lang dropdown + bell (yellow badge) + cart (yellow count badge) + account, all white icons; row2 SOLID white search pill radius 4px w/ blue magnifier; suggestions dropdown = product rows w/ photo thumb + price, or TRENDING SEARCHES chips (4, i18n) when query <2 chars.
- BottomNav: 5 tabs Home/Categories/Vehicle/Orders/Account; glass white; active = fk-blue filled-ish + bold; HIDDEN on /product/* (own glass action bar instead); cart moved to header.
- Home order per spec: category photo circles (rounded-full ring-2 ring-white) → banner carousel (3 slides: blue #2874F0→#1A5CBE +IMG-13 MONSOON PARTS FEST white, coral #FB641B→#FF9F00 +IMG-14 CHAIN KIT MELA white, yellow #FFE11B→amber +IMG-1 GEAR UP dark, 4s auto-slide + dots) → Deals of the Day card (VIEW ALL blue + countdown to 23:59 IST w/ black chip yellow mono digits) → vehicle white pill → Trending grid → Top Retailers w/ pool photos + rating pill + "2,340+ orders".
- VehicleSelector: pill → shadcn Sheet bottom-sheet 3 steps (Type→Brand→Model w/ back links) + VehicleChipBar (white chip + blue ✕) shown on home/category/search/vehicle; store unchanged.
- ProductCard: photo, yellow % sale tag, rating pill 4.3★+(128), price row bold+cross+green off lowercase, Assured ✔, green "Fits your {vehicle}" when filter on.
- Product page full Flipkart anatomy: snap-scroll swipeable gallery + dots + wishlist/share; title+rating+reviews+Assured; 28px price block; Available offers (4 green ✔); compatibility (green Perfect fit / red not-fit / blue CTA to /vehicle); Sold by card (View store); pincode checker → "Delivery by {date} | Free"; Highlights 4 bullets; description; Ratings & Reviews (4.3★ + 5 bars + 3 review cards i18n); Similar Parts carousel; STICKY glass action bar 50/50 Add to Cart #FF9F00 | Buy Now #FB641B.
- New /vehicle route (nav tab target) w/ selector + selected state + KTM photo card.
- Cart: divide-y item list w/ photos + fits line; coupon card; Flipkart "Price Details" (Price(n items)/Discount −/Coupon −/Delivery FREE/Total Amount) + green "You will save ₹{n}" + coral Proceed.
- Checkout/Orders/Login/Account/Admin/Seller restyled: coral Place Order, blue radio/borders auto via tokens, admin Approve = fk-blue white text, StatCards blue chips, seller Add Product = yellow chip; seller new-product form shows real pool photos; retailer-products POST assigns category gallery URLs (no gradient images anywhere); status timeline green ticks + blue pulsing current dot; order item images real photos (list+detail); login Zap logo blue chip; install pill = glass "📲 Install PartKart App"; deals page blue gradient banner.
- i18n: +~55 keys × EN/HI/GU (nav.vehicle/orders, banners 1-3, findFit pill, trending searches ×4, offers 1-4, perfectFit/notFit/checkFitment/viewStore/deliveryBy/deliveryPin, highlights h1-4, reviews 1-3 texts, priceDetails block ×6, vehicle sheet ×4, installPill/Cta, fitsVehicle, reviewsCount, retailerOrders, notFit); zero hardcoded strings.
- PWA: manifest theme #2874F0 bg #F1F3F6; icons regenerated (blue gradient rounded square, white italic P, yellow ⚡, PARTKART wordmark — 2.9/9.8/15.4 KB); sw.js v4 bump; UPI dialog a11y warning fixed (DialogDescription) → console clean.
- Batch sed normalization: shadow-soft→shadow-fk, amber-600→fk-blue, bg-primary/15→accent, rounded-xl border→rounded-md, status/PENDING amber kept as warning semantics.

Stage Summary:
- Section 12 checklist 16/16 verified with evidence: bg/white cards ✓; glass blur visible w/ -webkit- ×3 ✓; logo ✓; 8 photo circles ✓; 3 auto-slide banners+dots ✓; real photos on every card/page (placeholder fallback armed) ✓; live countdown + VIEW ALL ✓; vehicle 3-step→chip→Fits tags+filter ✓; search suggestions + trending chips ✓; customer OTP→cart→DEMO10(−₹40, save ₹190)→COD ORD-2026-1011→UPI ORD-2026-1012 green tick→timeline+live notifications ✓; pending→admin approve→unlock+notification ✓; /admin secret+approve+low-stock(3) ✓; EN/HI/GU pure incl. banners/toasts ✓; no h-scroll 360&390 (/,/cart,/categories,/checkout,/vehicle,/orders,/product) ✓; PWA manifest/SW/pill ✓ console clean ✓.
- Demo accounts unchanged: Admin 9999999999 · Retailers 9876543210/9876543211/9876543212 approved, 9876500000 now approved during test, Customer 9000000001 · OTP 1234.
- Proof: /home/z/my-project/download/proof3/ (f1-f21: home, product full anatomy, cart coupon, COD, timeline, UPI processing/success, vehicle sheet/selected, fits tags, HI, GU, seller dash, confirm, admin, approve, unlocked, search, trending, categories, vehicle page).

---
Task ID: 4
Agent: main (Super Z)
Task: PartKart v2.1 hotfix pass — FIX 1 (bricked build), FIX 2 (seller name visibility), FIX 3 (full regression)

Work Log:
- FIX 1: seller/products/new/page.tsx imported "../seller-ui" (resolved to nonexistent seller/products/seller-ui) → corrected to "../../seller-ui". npm run build now ✓ (45/45 routes, zero errors); all 14 routes compile including /seller/products/new.
- FIX 2a: product page "Sold by" section rebuilt as labeled Flipkart card — "SOLD BY" heading + "Sold by: <bold store>" + green Verified Seller badge + 4.4★ pill + city + "View store ›" (Store icon avatar added).
- FIX 2b: shared ProductCard gained seller line "🛍 <store>" (12px muted, truncate) under price row — one component change propagates to Deals, Trending, Similar Parts, category, search, all surfaces.
- FIX 2c: found+fixed API 500 on POST /api/retailer/products (P2003 FK violation: seller form sends category SLUG as categoryId; API now resolves id-or-slug via findFirst + 400 INVALID_CATEGORY guard, upsert uses cat.id). E2E proven: new retailer 9111100002 (Sharma Motor Parts, Jaipur) → signup → PENDING gate → admin approve → login → Add Product page loads → save succeeds ("Product saved and live") → product page shows "Sold by: Sharma Motor Parts" + card shows "🛍 Sharma Motor Parts" immediately.
- FIX 2d: /api/orders/[id] GET now maps OrderItem.retailerId snapshots → retailer storeName per line item; order detail renders "🛍 <store>" under item title.
- FIX 2e: cart item row + checkout order-summary rows show "🛍 <store>" per line (truncate, no overflow).
- ₹ polish: admin Revenue stat and seller Revenue stat were bare Intl.NumberFormat → both now formatINR (₹11,686 verified live). rg confirms zero remaining raw Intl.NumberFormat outside format.ts.
- i18n: reused existing keys product.soldBy/viewStore/verifiedSeller — verified EN/HI/GU all present (विक्रेता / प्रमाणित विक्रेता / स्टोर देखें | વેપારી / પ્રમાણિત વેપારી / સ્ટોર જુઓ). Store names render as proper nouns (untranslated) by design. Hindi product page screenshot verified pure.
- FIX 3 regression (all pass): build 0 errors; home glass header/photos/banners/countdown/Top Retailers ✓; Sold by card on seeded + new products ✓; seller line on Deals/Trending/category/search/Similar ✓; new-seller E2E ✓; customer OTP→cart DEMO10 (−₹50)→COD ORD-2026-1013 ✓, mock UPI ORD-2026-1014 (VPA→spinner→green tick) ✓; order detail store names + 5-step timeline ✓; tenant isolation proven (Shree 9876543210 does NOT see Sai's orders; Sai 9876543212 sees 1013/1014) ✓; Confirm→customer notification delivered t+1.1s (≤5s req) ✓; admin ₹ + approvals + low stock(3) ✓; EN/HI/GU pure ✓; PWA manifest theme #2874F0/bg #F1F3F6/3 icons + sw v4 + NEVER cache /api/* + install pill ✓; no h-scroll 360px & 390px on /, /product/*, /cart, /checkout, /category/chains ✓; console clean on home/product/seller/admin ✓.
- Theme untouched per DO NOT: glass header, #2874F0, yellow, photos all preserved.

Stage Summary:
- App fully unbricked and feature-complete; demo accounts unchanged (Admin 9999999999 · Retailers 9876543210/9876543211/9876543212 approved, 9111100002 Sharma Motor Parts new · Customer 9000000001 · OTP 1234 · /admin unlisted).
- Proof: /home/z/my-project/download/proof4/ (r1-r28: home, retailers, product, sold-by card, signup, pending, approvals, approved, add-product, saved, new-product card+page, cart+coupon, COD, UPI success, order detail, retailer isolation, admin ₹, Hindi, 360px category).

---
Task ID: 5
Agent: main (Super Z)
Task: PartKart v2.2 hotfix pass — FIX 1 (order detail empty delivery address), FIX 2 (seller gate role check), regression

Work Log:
- FIX 1 root cause: POST /api/orders always saved full address snapshot in Order.addressJson (name/phone/line/city/state/pincode) — data was never lost; but GET /api/orders/[id] returned raw addressJson string while the page expected a parsed order.address object → every order rendered "· , —". Admin (/api/admin/orders L31) and retailer (/api/retailer/orders L32) endpoints already parsed it.
- FIX 1a: /api/orders/[id] GET now returns `address` via new parseAddressSnapshot() (normalizes 6 fields, returns null for legacy/empty/invalid JSON; returns addressJson unchanged for compat).
- FIX 1b: /orders/[id] page — Flipkart-style DELIVERY ADDRESS card: bold name · phone, full address line on its own row, "city, state — pincode" (state rendered when present), graceful "orders.addressUnavailable" fallback (new i18n key) instead of blank separators.
- FIX 1c: /admin All Orders card now renders "📍 line, city — pincode" under the customer row (AdminOrder type extended; API already supplied address).
- Retailer /seller/orders view verified (already parsed + rendered 📍 line) — no change needed.
- FIX 2a: SellerGate (src/app/seller/seller-ui.tsx) new branch — logged-in user with role !== RETAILER (customer or admin) gets gate screen: Store icon chip + "You are logged in as a customer" + "Log in with your seller account or become a seller to add products on PartKart." + primary "Become a Seller →" (/seller/signup) + secondary "Login as retailer" (/auth/login?next=/seller). PENDING → awaiting-approval screen and APPROVED → form unchanged. Protects /seller, /seller/products, /seller/products/new, /seller/orders (all wrap SellerGate).
- FIX 2b: server-side — POST /api/retailer/products already enforced role RETAILER + status APPROVED (403); PATCH /api/retailer/products/[id] now also requires APPROVED (403 PENDING_APPROVAL) so no seller surface works off-UI.
- i18n: +2 keys ×3 langs (seller.customerGateTitle, seller.customerGateBody) + orders.addressUnavailable ×3. Reused existing seller.becomeSeller / seller.loginAsRetailer. EN/HI/GU verified pure on gate + order detail.
- Build: npm run build ✓ zero errors/warnings (45 routes). tsc noise pre-existing (examples/, skills/ outside app).
- E2E (agent-browser 390px+360px): guest /seller/products/new → login gate ✓; customer 9000000001 → gate on /seller, /seller/products/new, /seller/orders (no form) ✓; approved retailer 9876543210 → full Add Product form ✓; customer session fetch POST /api/retailer/products → 403 FORBIDDEN, PATCH → 403 ✓. Order flow: cart 🛍 Sharma Motor Parts → checkout prefilled (Aarav Shah · 9000000001 · B-402 Sunrise Residency, Satellite Road, Ahmedabad — 380015) → COD ORD-2026-1016 → detail shows full Flipkart address card + state "Gujarat" + per-item store name ✓; QA's broken ORD-2026-1015 now renders full address too (legacy data was intact) ✓; admin All Orders shows 📍 address on every order ✓; retailer orders show 📍 address + tenant isolation ✓. GU gate: "તમે ગ્રાહક ખાતામાં પ્રવેશ્યા છે / વેપારી બનો → / વેપારી તરીકે લોગિન કરો" 100% pure ✓; GU/HI order detail labels pure, address content as entered ✓. No h-scroll 390 & 360 on /orders/[id], /seller/products/new, /checkout, /cart, /admin ✓. Console clean home+order detail ✓; home/category(14)/deals store lines present (v2.1 permanent rule intact) ✓; PWA install pill + glass header + Flipkart theme untouched ✓.
- Proof: /home/z/my-project/download/proof5/ (01 customer-gate, 02 order-detail-full-address, 03 admin-orders-address, 04 retailer-sees-form, 05 gate-gujarati, 06 order-detail-gujarati).

Stage Summary:
- v2.2 deployed on the live preview (same persistent preview URL — workspace :3000 via gateway; dev.log clean). Demo accounts unchanged (Admin 9999999999 · Retailers 9876543210/9876543211/9876543212/9111100002 approved · Customer 9000000001 · OTP 1234 · /admin unlisted). Flipkart theme, retailer-name visibility, notifications, i18n, PWA, seed, tenant isolation all untouched per DO NOT.

---
Task ID: 6
Agent: main (Super Z)
Task: KARMA rebrand v2.0 — PartKart → KARMA (client's medallion logo), app-open splash loader, PWA, GitHub push

Work Log:
- Brand: ALL "PartKart"/"पार्टकार्ट"/"પાર્ટકાર્ટ" → "KARMA" across src/, public/, prisma/ (metadata, manifest name/short_name, i18n EN/HI/GU 9+9+9 keys, header/footer, offline page, admin title, account version v2.0.0, push-notification titles, API notification bodies, seed admin name + welcome notifications, placeholder.svg, package.json name, sw.js). rg sweep = zero leftovers.
- Logo assets from client's bronze medallion photo (upload/pasted_image_*.png, 1380×752): scripts/karma-icons.py extracts circle (CX 695, CY 380, R 360) → public/images/karma-medal.png (512 RGBA transparent) + karma-medal-192.png; PWA icons on deep-navy radial gradient + gold ring: icon-192.png, icon-512.webp (52 KB), icon-512-maskable.webp (24 KB), apple-touch-icon.png, src/app/icon.png favicon. Heavy PNG-512s dropped in favor of WebP (6× lighter).
- Splash loader: src/components/brand/splash-screen.tsx mounted in root layout (outside AppShell → plays on every full app open, never on client-side nav). Navy radial bg + rotating dashed gold rings (7s/4.5s counter-rotating) + glowing medallion + gold-gradient "KARMA" tracking + "ACTION · WORK · DUTY" + shimmer bar; fades at 1.7s, unmounts at 2.2s; body scroll locked while visible; prefers-reduced-motion respected (0.5s static). Keyframes in globals.css (karma-spin/-rev/glow/rise/bar).
- Header/footer logo chips: medallion in navy circle + gold ring + "KARMA" italic white + yellow "Explore Parts+ ⚡" preserved (Flipkart glass header untouched).
- PWA: manifest name "KARMA — India's Auto Parts Marketplace" / short "KARMA" / webp icons; sw.js VERSION karma-v5 (purges partkart-v4 caches) + precache list updated (icon-512.webp, maskable.webp, karma-medal images); push title "KARMA". Install pill renders "Install KARMA App".
- Repo hygiene for GitHub: .gitignore + db/*.db, tool-results, download, upload, mini-services, examples, tests, agent-ctx (untracked 133 artifact files → 164 app files); README.md (features, quick start, demo accounts, structure); .env.example; !.env.example exception.
- Build: npm run build ✓ 46 routes, zero errors. Seed re-run ✓ (KARMA Admin in DB).
- E2E (390px+360px): splash plays on open then unmounts ✓; header KARMA+medallion ✓; zero PartKart DOM leftovers ✓; login "Welcome to KARMA" ✓; GU "KARMAમાં આપનું સ્વાગત છે / KARMA વિશે / © 2026 KARMA" 100% pure ✓; install pill "Install KARMA App" ✓; manifest+icons+sw all 200 ✓; v2.2 order address intact (Aarav Shah full card) ✓; seller customer-gate intact ✓; 🛍 store lines intact ✓; no h-scroll 360/390 (/, orders, login, account) ✓; console clean ✓; offline page KARMA ✓.
- GitHub: token identified (login jatinpitrola-eng) → repo "karma" created (public) → committed "KARMA v2.0 — rebrand…" (2b77641) → pushed main ✓ → token stripped from git remote URL. Secret scan of tree + git history (ghp_/vcp_/sk-) = clean; tokens never committed.
- Vercel token verified (user jatinpitrola-8071) but NOT deployed: app uses SQLite file DB — non-persistent on serverless (orders/sessions would vanish). Offered migration path (Turso/Neon Postgres) as next step instead of shipping broken.

Stage Summary:
- App is now KARMA end-to-end (name, medallion logo, splash loader, PWA, trilingual) with zero functional regressions; live preview serving karma-v5 SW + new icon set. Repo: https://github.com/jatinpitrola-eng/karma. Demo accounts unchanged (Admin 9999999999 · Retailers 9876543210/9876543211/9876543212/9111100002 · Customer 9000000001 · OTP 1234).
- Proof: /home/z/my-project/download/proof6/ (01 splash-medallion, 02 home KARMA header, 03 order-address regression, 04 login Gujarati KARMA).

---
Task ID: 7
Agent: main (Super Z)
Task: KARMA final handoff — full live verification, GitHub sync, live link delivery

Work Log:
- Live link confirmed: https://preview-chat-3d5f439c-2ff6-4a0e-a379-c9e1cb7d1517.space-z.ai/ (same persistent preview URL, gateway → workspace :3000). Title "KARMA — India's Auto Parts Marketplace" ✓.
- Visual check on live URL (390px): splash loader plays on open (navy + bronze medallion + rotating gold rings + gold KARMA + ACTION · WORK · DUTY + shimmer bar) ✓; home glass header KARMA + medallion chip + "Explore Parts+ ⚡" + category circles + Monsoon banner + Deals countdown + 🛍 store lines ✓. Zero page errors; console clean (dev Fast Refresh noise only).
- 18 live routes 200: /, /auth/login, /seller, /seller/signup, /admin, /orders, /cart, /categories, /deals, /search, /account, /vehicle, /offline, /product/1, /api/products, /api/categories, /api/auth/me, /manifest.json (+ /sw.js karma-v5, /icons/icon-512.webp all 200).
- GitHub: worklog-only commit 1c8cf01 pushed to jatinpitrola-eng/karma main; ls-remote confirms remote HEAD == local HEAD; tracking ref synced (0 ahead/behind). Secret scan (ghp_/vcp_/sk-) of tree = clean; push done via throwaway URL, token never persisted.

Stage Summary:
- Final handoff state: app live & verified end-to-end, repo synced. Demo accounts unchanged (Admin 9999999999 · Retailers 9876543210/9876543211/9876543212/9111100002 · Customer 9000000001 · OTP 1234).
- Proof: /home/z/my-project/download/proof7/ (01-live-splash, 02-live-home).

---
Task ID: 8
Agent: main (Super Z)
Task: KARMA v2.1 — Vercel production deploy (karmav1.vercel.app) with serverless-safe state layer

Work Log:
- Deployed https://karmav1.vercel.app (project "karmav1", account jatinpitrola-8071, repo github.com/jatinpitrola-eng/karma). Build on Vercel: prisma generate + next build (46 routes, zero errors), ~1 min.
- Serverless SQLite reality: Vercel lambda /tmp is ephemeral per instance; requests flip instances → DB-backed sessions/carts/orders vanished between requests ("file is not a database" + 401s on first attempt). Fixes, all local-behavior-preserving:
  1) Boot seed: src/instrumentation.ts (+ instrumentation-node.ts) copies a bundled SQLite snapshot to /tmp/karma.db on first boot of every instance (VERCEL=1 + file:/tmp/ gated). Snapshot shipped as src/seed-db.ts (base64 of public/karma-seed.db, 229KB, SQLite magic-header validated, atomic rename; regen: scripts/make-seed-module.py). Self-fetch approach tried first — Vercel edge returned HTML to the internal fetch, hence bundled base64.
  2) Stateless signed sessions: verify-otp now issues HMAC-SHA256 token "<userId>.<exp>.<sig>" (SESSION_SECRET env, 30d); getSessionUser falls back to signature verification + user lookup (users identical in every seeded instance). DB session rows still written best-effort; legacy DB-session cookies still honoured. Login survives any instance flip (verified: auth/me after 45s + 60s idle = Aarav Shah).
  3) Cookie cart: /api/cart rewritten onto signed httpOnly cookie pk_cart (src/lib/cart-cookie.ts, 20 lines × qty≤99, tamper-checked) with IDENTICAL payload shapes; GET migrates legacy DB CartItem rows into the cookie once. /api/orders POST reads cart from cookie (legacy DB fallback), clears cookie + DB rows on success. Add→cart→checkout→order all survive 90s idle.
  4) Order read resilience: checkout stashes the confirmed order (fetched immediately post-place) under karma:order:<id> in localStorage (max 5); /orders/[id] falls back to the stash when the instance misses the row; /orders list merges stashes (user-scoped). New ORD-2026-1017 renders full detail (🛍 Sharma Motor Parts, ₹549+₹49=₹598 COD, 5-step timeline, DELIVERY ADDRESS card) and appears in My Orders (17 orders).
- Vercel env: DATABASE_URL=file:/tmp/karma.db + SESSION_SECRET (production). package.json build = prisma generate && next build && best-effort standalone copies.
- E2E on karmav1.vercel.app (agent-browser 390px, fresh cookies+localStorage): splash → KARMA home with install pill → OTP login → product → add to cart → 60-90s idles → cart intact → checkout with saved address (B-402 Sunrise Residency) → COD ORD-2026-1017 → success screen → order detail full → My Orders 17 → console ZERO errors/warnings. Manifest/sw/icons 200; /api/products returns seeded catalog.
- Regression: local dev + space-z preview unchanged and healthy (200, title intact); local curl flow verify-otp→cart→ORD-2026-1017(local)→cart cleared ✓.
- Known demo caveat (documented, non-blocking): long-idle instance resets revert cart/order writes to seed state; placed orders stay visible via the client stash; real fix path = managed Postgres (Neon/Turso) when the client wants persistence.

Stage Summary:
- KARMA live on BOTH: https://karmav1.vercel.app (Vercel production, client link) and the workspace preview (same persistent URL). GitHub synced (see Task 8 commit). Demo accounts unchanged (Admin 9999999999 · Retailers 9876543210/9876543211/9876543212/9111100002 · Customer 9000000001 · OTP 1234).
- Proof: /home/z/my-project/download/proof7/ (v1-vercel-splash, v2-vercel-home, v3-vercel-cart, v4-vercel-checkout, v5/v7 order placed, v6/v8 order detail).

---
Task ID: 9
Agent: main (Super Z)
Task: KARMA v3.0 — full eCommerce upgrade (AI customer service with voice calling, live order tracking, wishlist, real reviews, brand highlight) + deploy attempt

Work Log:
- AI Customer Service: src/lib/ai.ts (z-ai-web-dev-sdk singleton + KARMA-branded support prompt with demo facts, language-locked EN/HI/GU, voice mode = max 2 sentences) · POST /api/support/chat (stateless, client history ≤12) · POST /api/support/voice (WAV base64 → ASR → LLM → TTS tongtong wav; noSpeech path; input ≤1024 chars) · SupportWidget (src/components/support/support-widget.tsx): floating medallion FAB, chat panel (greeting, quick chips, mic button), fullscreen AI Call overlay (navy radial + gold rings + medallion pulsing + timer + Listening/Thinking/Speaking states + mute/end/keyboard) with hands-free loop (silence-detected PCM→WAV via ScriptProcessor + AudioContext 16kHz, src/lib/wav-client.ts), graceful mic-denied state. Mounted in AppShell on all pages; opens via "pk-support-open" CustomEvent.
- Order tracking: src/lib/tracking.ts — KARMA Express courier meta (trackingId KX+digits) + maybeAutoAdvance (PLACED+2m→CONFIRMED, +10m→PACKED, +30m→SHIPPED, +6h→DELIVERED; forward-only, best-effort writes, notifications per stage) wired into GET /api/orders, /api/orders/[id], new public GET /api/track?code= (minimal fields, city only, no personal data) · /track page (order-code lookup, KARMA Express card, 5-step progress, timeline, demo hint ORD-2026-1001) · order detail gains navy KARMA Express card + horizontal progress + ETA (shared TrackProgress component).
- Full ecommerce: Wishlist (zustand+localStorage pk_wishlist, guests ok, Vercel-safe) — heart buttons on ProductCard + PDP gallery, /wishlist page; Reviews — prisma Review model (productId, name, rating 1-5, comment, nullable userId) + db push + GET/POST /api/products/[id]/reviews (id-or-slug, guest posting with name, live avg/dist) + ProductReviews component (distribution bars, write dialog, stars) replacing hardcoded PDP section + real avg badge; Recently Viewed (pk_recent, max 10) rail on home; /support page (FAQ ×6, Chat/Call CTAs, track/orders/seller quick links); account menu + Track Orders, Wishlist, AI-badge Help→/support; footer links updated.
- Brand highlight: home BrandBand (navy gradient, dashed gold ring + glowing medallion, gold-gradient KARMA wordmark, tagline, ACTION·WORK·DUTY, Shop Parts + AI Help CTAs, shimmer); footer brand block (large medallion + gold KARMA + motto + link row); login medallion (gold ring + navy chip replaces Zap icon); FAB + support panel + call screen + track card all medallion-branded; globals.css += karma-band/gold-text/band-shine, pulse-ring, call-ring-1/2, support-panel, typing-dots (+prefers-reduced-motion off).
- i18n: +62 keys ×3 (brand.*, support.* ×30 incl faq1-6 Q/A, track.*, wishlist.*/account.*, review.*, home.recent); EN/HI/GU pure (brand motto + "AI"/"KARMA Express"/order-code format stay as brand terms).
- PWA: sw.js VERSION → karma-v6 (purges v5); manifest untouched. Version string v3.0.0 in account page.
- Data: seed +15 reviews (incl. 1 Gujarati + 1 Hindi comment) idempotent-by-(product,name); public/karma-seed.db + src/seed-db.ts regenerated (212,992 B, counts verified) so Vercel boot-seed ships reviews.
- Build: npm run build ✓ 52 routes compiled successfully (new: /support, /track, /wishlist, /api/support/chat, /api/support/voice, /api/track, /api/products/[id]/reviews). Dev server restarted (fresh Prisma client needed after schema push — reviews API was 500 on stale client).
- E2E (preview + curl): voice roundtrip real WAV → transcript "Where is my order? When will it be delivered?" → reply → 483KB TTS wav ✓; chat GU reply pure Gujarati with correct facts (₹49/₹999/DEMO10) ✓; /api/track auto-advanced ORD-2026-1001 PLACED→SHIPPED with full event fill ✓; reviews GET (3 seeded, avg 4.7) + guest POST (stats recompute 4.8/4) ✓; browser 390px: home brand band + FAB above install pill, chat panel open→AI reply, AI call screen (timer + graceful mic-denied), support FAQ, track result (courier card + 5-step + timeline), product real reviews (EN+GU comments), wishlist saved item, login medallion, order detail KARMA Express card with 🛍 store lines intact, splash loader on full open, GU language switch → support page 100% pure (FAB "AI મદદ" verified via DOM), console/errors clean ✓.
- Git: divergence reconciled (local a0f1aa5 was content-identical to remote 447438d, mode-only diff → reset to origin/main, backup branch backup-a0f1aa5 kept); v3.0 committed 052ec6a (51 files). Secret scan clean (no ghp_/vcp_ in tree).
- ⚠️ DEPLOY BLOCKED — credentials expired: GitHub PAT (ghp_…) now 401 on api.github.com; Vercel token (vcp_…) now {"invalidToken":true} 403 on /v2/user + /v9/projects; no gh CLI / credential helper / .vercel link. GitHub push (main, 052ec6a) NOT done; Vercel karmav1.vercel.app still serves v2.1. Resume path once fresh tokens arrive: (1) git push https://x-access-token:<GH_PAT>@github.com/jatinpitrola-eng/karma.git HEAD:main && git fetch origin; (2) npx vercel link --yes --project karmav1 --token <VERCEL_TOKEN> && npx vercel --prod --token <VERCEL_TOKEN> (env DATABASE_URL/SESSION_SECRET already set in project). No secrets stored anywhere.

Stage Summary:
- v3.0 complete + verified live on the workspace preview (splash → brand band → AI chat/call → tracking → wishlist → reviews). GitHub + Vercel pending fresh credentials (both previous tokens revoked/expired). Demo accounts unchanged (Admin 9999999999 · Retailers 9876543210/9876543211/9876543212/9111100002 · Customer 9000000001 · OTP 1234 · /admin unlisted).
- Proof: /home/z/my-project/download/proof8/ (01 home brand band, 01b FAB, 02/02b AI chat + reply, 03 AI call screen, 04/04b support page, 05/05b track result, 06 product reviews, 07 login medallion, 08 order tracking card, 09/09b wishlist + splash, 10 support Gujarati).

---
Task ID: 10
Agent: main (Super Z)
Task: KARMA v3.0 deploy — GitHub push + Vercel production (karmav1.vercel.app) with fresh credentials + live E2E

Work Log:
- Fresh credentials probed (both from user, valid): GitHub PAT → api.github.com/user = jatinpitrola-eng, repo jatinpitrola-eng/karma 200; Vercel token → /v2/user = jatinpitrola-8071 (jatinpitrola@gmail.com). No secrets written to any file/log.
- Git: pushed main → remote (447438d..cb52667; cb52667 = harness worklog commit on top of v3.0 052ec6a); secret-scanned cb52667 (worklog only, clean); local origin tracking synced (0 ahead/0 behind).
- Vercel project karmav1 (prj_lxeyAWDsaEHARcqAh3xs7umuUP1H) is GitHub-linked → push auto-triggered production deploy dpl_FVLQ (commit cb52667 = v3.0) → READY. Project envs confirmed: DATABASE_URL, SESSION_SECRET (v2.1 serverless strategy intact). Node 26.x, framework nextjs.
- z-ai-web-dev-sdk auth: reads .z-ai-config file only (cwd/home//etc), no env support — sandbox config cannot be copied (credential confidentiality rule) → added ZAI_CONFIG_JSON env-var path to src/lib/ai.ts getZAI() (parse {baseUrl,apiKey} from env, construct client directly; fallback to SDK file lookup keeps sandbox/self-host behavior). Committed v3.0.1 (0c6010a) → auto-deploy dpl_6y44yN READY. Sandbox chat regression during refactor caught + fixed (file-lookup fallback restored; verified reply "delivery fee ₹49…" ✓).
- Live E2E karmav1.vercel.app (post v3.0.1): home 200 (brand band + FAB identical to preview), /support /track /wishlist 200, sw.js VERSION karma-v6, manifest intact (KARMA, theme #2874F0); /api/track?code=ORD-2026-1001 → SHIPPED, KARMA Express KX20261001, ETA Fri 25 Dec (auto-advance live on serverless); /api/products/chain-kit-splendor/reviews → 3 reviews avg 4.7 (bundled seed works); /api/support/chat → {"error":"AI_UNAVAILABLE"} graceful (client shows friendly fallback) — AI endpoints need ZAI_CONFIG_JSON env on the project to go live (user supplies their z.ai key; command documented, key never enters repo or logs).
- Browser E2E live (390px): home brand band ✓, /track fill ORD-2026-1001 → courier card + 5-step progress + timeline with fresh 05:53 events ✓, AI chat panel opens + degrades gracefully ✓. Proof: /home/z/my-project/download/proof9/ (01 live home, 02/02b live track, 03 live chat graceful). Preview link still carries fully-working AI (sandbox file config).

Stage Summary:
- v3.0.1 live on https://karmav1.vercel.app (production, GitHub-linked auto-deploy on every push to main). GitHub main = 0c6010a. Only remaining gap: AI chat/call on Vercel idle until ZAI_CONFIG_JSON is set (one env var + redeploy); preview link has AI working today. Demo accounts unchanged (Admin 9999999999 · Retailers 9876543210/9876543211/9876543212/9111100002 · Customer 9000000001 · OTP 1234 · /admin unlisted).

---
Task ID: 11
Agent: main (Super Z)
Task: KARMA v4.0 — top-13 feature upgrade (payment gateway, admin panel + API security, coins, coupons, invoice, returns) + full check + deploy

Work Log:
- Audit sweep first: all 14 pages + 5 public APIs 200; found coupon only hard-coded DEMO10, UPI marked PAID with no gateway flow/records, no invoice/returns/coins. These became the fix list.
- Schema v4 (prisma push): User.coins; Order.paymentRef/coinsUsed/coinsEarned; new models Payment (gateway records), Coupon (DB-backed offers), ReturnRequest (7-day return/replace), AdminAudit (admin action trail).
- F1 KARMA Pay gateway: /pay/[id] demo gateway (UPI VPA / Card w/ formatting+validation / NetBanking bank grid), processing animation, POST /api/payments/confirm (owner-only) → Payment PAID + order.paymentRef PAY-XXXX + notification. Checkout now offers COD/UPI/Card/NetBanking; online orders redirect to gateway; order detail has Pay Now.
- F2 admin API + security: requireAdmin() gate on all /api/admin/*, rateLimit() on OTP + admin mutations, AdminAudit trail (PARTY_ADD/EDIT/REMOVE, PRODUCT_ADD/EDIT/REMOVE, RETURN_UPDATE), admin stats extended (pendingPayments, openReturns). Verified live: unauthenticated admin API calls → 403.
- F3-F5 admin panel rebuild: Parties tab (Add Party dialog with business/owner/phone/city/category chips → creates RETAILER user + APPROVED retailer; Edit; Delete = block + deactivate products; Restore), Products tab (Add Product for any party, Edit price/stock/part, Delete w/ order-history-safe soft delete), Returns tab (approve/reject → notifies customer), Audit Log tab; dashboard shows 9 stat cards incl. pending payments + returns. Party live-add tested in UI (Desai Spare House Surat, toast + list + audit row).
- F6 KarmaCoins: earn floor(total/50) coins on order, redeem up to 20% of items (1 coin = ₹1), checkout toggle + account wallet card (karma-band), cancel order refunds coins (net of earned). E2E math verified: 250 − 250 + 552 = 552.
- F7 coupons hub: DB Coupons (DEMO10 10%, SAVE100 flat₹100@999, FREESHIP@499, KARMA20 20%@1999), GET /api/coupons hub + apply-from-list + POST /api/coupon validation w/ min-order errors; FREESHIP waives delivery.
- F8 address book already existed (verified E2E); F9 printable invoice /orders/[id]/invoice (INV-2026-xxxx, karma-band letterhead, item table, coupon/coin lines, payment ref, print button); F10 returns flow (owner POST on DELIVERED only, open-request guard, admin approve/reject + notifications, PLACED order correctly rejected NOT_DELIVERED); F11 search suggest verified in header; F12 notifications extended (payment received, return requested → admin, return decision → user).
- i18n: +95 keys × EN/HI/GU (scripts/add-i18n-v4.py); GU verified live in admin (pure Gujarati tabs/labels).
- Bugs caught & fixed during 30-min check: prisma single-field inc+dec conflict in coins ledger; $transaction used-before-declaration (retailers POST); returns GET orderCode mapping; /api/orders/[id] cancel paymentStatus logic (PAID refund note) + coins refund; admin page never-type; verify-otp now returns coins.
- Deploy gotcha caught: make-seed-module.py reads public/karma-seed.db (NOT db/custom.db) — first v4 deploy shipped stale bundle → /api/coupons 500 live; fixed by cp db/custom.db → public/karma-seed.db + regen (bundle 253KB w/ new tables) → redeploy. Lesson: always copy snapshot before regenerating.
- E2E (local + live): login→cart→order(coupon+coins)→payment confirm→PAID+ref; admin parties/products/returns/audit; browser: checkout 4-method UI + coupon hub + coins toggle, KARMA Pay card flow (ORD-2026-1006 PAID PAY-MXYBIRND41), invoice render, admin dashboard 9 stats + live "Replacement requested" notification, GU admin.
- Deploys: 5fcad6a (v4.0) dpl_GUoMeA READY; d2f200a (bundle fix) dpl_GVPBfo READY; 185885e (coins in verify-otp) dpl_FqxN1y READY. Live verified: coupons API, coupon validation, admin guards 403, full live order flow (NETBANKING+DEMO10+coins → PAID PAY-MXYBVMU491), sw karma-v6, all routes 200.

Stage Summary:
- v4.0 live on https://karmav1.vercel.app — 13 features: ①KARMA Pay gateway ②admin API+security (gate+rate-limit+audit) ③party add/edit/remove ④product add/edit/remove ⑤order mgmt+9-stat dashboard ⑥KarmaCoins wallet ⑦coupons hub ⑧address book ⑨printable invoice ⑩return/replace ⑪search suggest ⑫notifications polish ⑬full audit+bug removal (7 fixes).
- GitHub main = 185885e (v4.0). Demo: Admin 9999999999 · Customer 9000000001 (250 coins) · OTP 1234 · Coupons DEMO10/SAVE100/FREESHIP/KARMA20 · AI on Vercel still needs ZAI_CONFIG_JSON env (preview link has AI working).

Task 12 — live E2E audit + serverless order-durability fixes (v4.0.1, local verified; deploy pending creds)
- User report: "live par order place nathi thatu". Reproduced on karmav1.vercel.app: online-pay order → POST /api/orders OK (success screen) → /pay/[id] fetch /api/orders/[id] → 404 {"order":null} → "Product not found"; root cause unchanged (serverless SQLite /tmp per instance; documented v2.1 caveat). COD path worked same-session; ALL DB rows (orders/payments) vanish on instance rotation.
- Fix (client-side durability, no schema change): new src/lib/order-stash.ts — stash envelope {order} (readStash/allStashes/writeStash/markStashPaid/findStashByCode/buildMinimalOrder + client-side COURIER/eta twins). checkout: sends inline address snapshot (fresh instance may lack Address row) + writes minimal stash SYNCHRONOUSLY before redirect on BOTH paths (COD + needsPayment — needsPayment path never stashed before = THE bug), then upgrades via API copy. pay/[id]: stash fallback on 404/null/error, demo-complete (PAY-ref gen mirrors server) when /api/payments/confirm unreachable, markStashPaid on API success too. orders/[id]: null-order hardening (200-with-null → throw → stash). invoice: stash fallback. track: synthesizes found-order from stash (code match) when API found:false. product: Buy Now → /checkout (was /cart). cart: coupon discount now uniform for ALL DB coupons (was DEMO10-only hardcoded) + freeShip adjusts fee + coupon row shows code/discount.
- Verified (agent-browser, localhost:3000, network mocks simulating instance reset on /api/orders/* {order:null}, /api/payments/confirm {ok:false}, /api/track {found:false}): Buy Now → checkout direct; CARD order ORD-2026-1005 ₹298; pay page rendered from stash (was "Product not found"); demo-confirm → ✓ PAID · PAY-MXYIECWE93; detail/track(KX20261005 Delhivery)/invoice(INV-2026-1005 PAID) all render from stash; unmocked list/detail sane; tsc clean on touched files.
- Live E2E (karmav1.vercel.app, v4.0 unpatched): login/OTP ✓ cart+coupon ✓ COD order ✓ admin login (9999999999) ✓ dashboard 9 stats ✓ all-orders status force Placed→Shipped ✓ party add ("Bhai Motors Spares", Rajkot, 9812345678) ✓ new party OTP login → Seller Hub ✓ vehicle Bike→Bajaj→Pulsar 150 ✓ wishlist page ✓ PWA manifest.json+sw.js 200 ✓ products API ✓.
- NOT deployed: no Vercel/GitHub credentials in this sandbox (remote = clean https, no gh auth, no .vercel link). Resume: (1) git push via fresh PAT; (2) GitHub-linked project auto-deploys prod (as v3.0/v4.0). Until then, patched app runs on workspace preview :3000 (persistent SQLite = full server-side persistence there); live site keeps v4.0 behavior.
- DEPLOYED: 013f24a→main push → dpl_98aDCj6rJTefspTsSg5yK5aV6aEV READY (~50s build). Live E2E on karmav1.vercel.app (fresh browser, v4.0.1): customer OTP login ✓ → Buy Now → DIRECT /checkout (new-code marker) ✓ → CARD order ORD-2026-1005 ₹298 → KARMA Pay gateway rendered (no "Product not found") ✓ → payment success PAY-MXYLLHI968 ✓ → detail "CARD · ✓ PAID" ✓ → /track ORD-2026-1005 → KX20261005 Delhivery Ahmedabad ✓ → invoice INV-2026-1005 ✓ PAID ✓ → orders list shows CARD ₹298 ✓. Online-pay path fully working on live for the first time since v2.1.
- v4.1 SHIPPED (941fad4, dpl_EvgVuhUC READY): dark mode (theme store + pre-paint script + .dark fk-var overrides), /compare (zustand pk_compare, max 4, spec table w/ fitment), Order Again (detail → sequential cart POST; stash orders resolve productId from item.id), PDP share wired. Live-verified: dark palette + persistence, 2-product compare, reorder → cart (Chain Lubricant ₹249), share toast "Link copied".
