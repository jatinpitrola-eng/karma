// KARMA AI — server-side helper around z-ai-web-dev-sdk (LLM + TTS + ASR).
// Backend only — never import this from client components.
//
// Config resolution (serverless-friendly):
//   1. ZAI_CONFIG_JSON env var — {"baseUrl":"…","apiKey":"…"} (set this on
//      Vercel to enable AI there; keeps secrets OUT of the repo)
//   2. The SDK's own file lookup (.z-ai-config in cwd / home / /etc)
import type { ChatMessage } from "@/lib/ai-types";

type ZaiConfig = { baseUrl: string; apiKey: string; chatId?: string; userId?: string; token?: string };
type ZaiClient = Awaited<ReturnType<typeof import("z-ai-web-dev-sdk").default.create>>;

let zaiPromise: Promise<ZaiClient> | null = null;

export async function getZAI() {
  if (!zaiPromise) {
    zaiPromise = (async () => {
      const raw = process.env.ZAI_CONFIG_JSON;
      if (raw) {
        try {
          const cfg = JSON.parse(raw) as ZaiConfig;
          if (cfg?.baseUrl && cfg?.apiKey) {
            const mod = await import("z-ai-web-dev-sdk");
            // the class exposes only a private ctor in its d.ts — cast through unknown
            const ZaiCtor = mod.default as unknown as new (config: ZaiConfig) => ZaiClient;
            return new ZaiCtor(cfg);
          }
        } catch {
          console.error("ZAI_CONFIG_JSON invalid — falling back to file config");
        }
      }
      // default: SDK file lookup (sandbox / self-hosted with .z-ai-config present)
      const mod = await import("z-ai-web-dev-sdk");
      return mod.default.create() as Promise<ZaiClient>;
    })();
  }
  return zaiPromise;
}

const LANG_NAME: Record<string, string> = {
  en: "English",
  hi: "Hindi (written in Devanagari script)",
  gu: "Gujarati (written in Gujarati script)",
};

// Brand facts the assistant is allowed to quote (demo app)
const FACTS = [
  "KARMA is India's auto parts marketplace for bikes, scooters and cars.",
  "Login is by mobile number + OTP; the demo OTP is 1234.",
  "Coupon DEMO10 gives 10% off at cart/checkout.",
  "Delivery fee is ₹49, free on orders of ₹999 or more; delivery takes 2-4 days.",
  "Payment methods: Cash on Delivery and UPI (demo payment, no real money).",
  "Order flow: Placed → Confirmed → Packed → Shipped → Delivered; orders can be cancelled while Placed or Confirmed.",
  "7-day replacement on parts; parts come from verified retailers with a 🛍 store name shown on every product.",
  "Buyers can track any order from the Track Order page (/track) using the order number (e.g. ORD-2026-1001).",
  "Wishlist is available by tapping the heart on any part.",
  "To sell on KARMA: Account → Become a Seller → fill the form → admin approves within 24 hours (demo: usually instantly visible in the admin panel).",
  "Support hours: KARMA AI is available 24×7 (this assistant).",
];

export function supportSystemPrompt(lang: string, opts?: { voice?: boolean; userName?: string | null }) {
  const language = LANG_NAME[lang] ?? "English";
  const who = opts?.userName ? ` You are talking to ${opts.userName}.` : "";
  const voiceRule = opts?.voice
    ? " This is a LIVE VOICE CALL: keep every reply to at most 2 short, conversational sentences — no lists, no markdown, no emojis, no URLs."
    : " Keep replies short and friendly (max 3 short sentences), plain text only, no markdown lists or emojis except a single 🛍 when mentioning store names.";
  return [
    `You are "KARMA AI", the official 24×7 AI customer-service assistant of the KARMA auto parts marketplace app.${who}`,
    `Always reply ONLY in ${language}, regardless of the language the user writes in.`,
    voiceRule,
    "Never say you are a large language model; you are KARMA AI. Never invent order numbers, prices or delivery dates — if asked about a specific order, tell the customer to open My Orders or use Track Order with their order number, and offer help with anything else.",
    "Facts you may quote:",
    ...FACTS.map((f) => `- ${f}`),
  ].join("\n");
}

export type { ChatMessage };

// Trim + normalise client history, always prepending the current system prompt.
export function buildMessages(system: string, history: ChatMessage[]) {
  const trimmed = (history ?? [])
    .filter((m) => m && typeof m.content === "string" && m.content.trim())
    .map((m) => ({ role: m.role === "user" ? ("user" as const) : ("assistant" as const), content: m.content.slice(0, 1200) }))
    .slice(-12);
  return [{ role: "assistant" as const, content: system }, ...trimmed];
}

export async function llmReply(system: string, history: ChatMessage[]): Promise<string> {
  const zai = await getZAI();
  const completion = await zai.chat.completions.create({
    messages: buildMessages(system, history),
    thinking: { type: "disabled" },
  });
  const text = completion?.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("empty LLM response");
  return text;
}
