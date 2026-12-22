// Coupon + KarmaCoins math shared by /api/coupon, /api/orders and /api/coupons.
export type CouponLike = { code: string; title: string; type: string; value: number; minOrder: number };

export function couponDiscount(c: CouponLike, itemsTotal: number, deliveryFee: number) {
  if (itemsTotal < c.minOrder) return null;
  if (c.type === "PERCENT") return { discount: Math.round((itemsTotal * c.value) / 100), freeShip: false };
  if (c.type === "FLAT") return { discount: Math.min(c.value, itemsTotal), freeShip: false };
  if (c.type === "FREESHIP") return { discount: 0, freeShip: deliveryFee > 0 };
  return null;
}

// KarmaCoins: 1 coin = ₹1; redeem up to 20% of items value.
export function coinsMax(itemsTotal: number) {
  return Math.floor(itemsTotal * 0.2);
}
export function coinsRedeemable(balance: number, itemsTotal: number) {
  return Math.max(0, Math.min(balance, coinsMax(itemsTotal)));
}
// Earn 2% of the final total, rounded down (₹50 spend → 1 coin).
export function coinsEarn(total: number) {
  return Math.floor(total / 50);
}
