// KARMA admin helpers — role gate + audit trail + in-memory rate limiter.
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, type SessionUser } from "@/lib/session";

// Admin gate: session role must be ADMIN. Admin login itself is OTP-based on
// the unlisted /admin route (no admin credentials in the repo, no public hint).
export async function requireAdmin(req?: NextRequest): Promise<SessionUser | null> {
  const u = await getSessionUser(req);
  return u && u.role === "ADMIN" ? u : null;
}

// Best-effort audit write — never blocks the admin action itself.
export async function adminAudit(actor: string, action: string, detail: string) {
  try {
    await db.adminAudit.create({ data: { actor, action, detail } });
  } catch {
    /* audit is best-effort */
  }
}

// Sliding-window rate limiter (per process). Protects OTP sends and admin
// mutations from hammering; on serverless it is per-instance, which is still
// enough to blunt abuse.
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (b.count >= limit) return false;
  b.count += 1;
  return true;
}
