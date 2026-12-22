import { NextRequest, NextResponse } from "next/server";
import { llmReply, supportSystemPrompt } from "@/lib/ai";
import type { ChatMessage } from "@/lib/ai-types";

export const runtime = "nodejs";
export const maxDuration = 60;

// POST /api/support/chat — KARMA AI text support (stateless, history from client)
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const message = String(body?.message ?? "").slice(0, 1500).trim();
    if (!message) return NextResponse.json({ error: "EMPTY_MESSAGE" }, { status: 400 });

    const lang = ["en", "hi", "gu"].includes(body?.lang) ? body.lang : "en";
    const history: ChatMessage[] = Array.isArray(body?.history)
      ? body.history.slice(-10).map((m: ChatMessage) => ({
          role: m?.role === "user" ? "user" : "assistant",
          content: String(m?.content ?? "").slice(0, 1200),
        }))
      : [];
    history.push({ role: "user", content: message });

    const system = supportSystemPrompt(lang, { userName: body?.userName ? String(body.userName).slice(0, 40) : null });
    const reply = await llmReply(system, history);
    return NextResponse.json({ reply });
  } catch (e) {
    console.error("support/chat error:", e);
    return NextResponse.json({ error: "AI_UNAVAILABLE" }, { status: 502 });
  }
}
