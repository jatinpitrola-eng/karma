import { NextRequest, NextResponse } from "next/server";
import { getZAI } from "@/lib/ai";

export const runtime = "nodejs";
export const maxDuration = 60;

// POST /api/search/voice — mic WAV (base64) → ASR → { text }
// Search-only twin of /api/support/voice (no LLM/TTS — fast and cheap).
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const audio = typeof body?.audio === "string" ? body.audio : "";
    if (!audio || audio.length < 200) return NextResponse.json({ error: "NO_AUDIO" }, { status: 400 });
    if (audio.length > 12_000_000) return NextResponse.json({ error: "AUDIO_TOO_LARGE" }, { status: 413 });

    const zai = await getZAI();
    let text = "";
    try {
      const asr = await zai.audio.asr.create({ file_base64: audio });
      text = String(asr?.text ?? "").trim();
    } catch {
      return NextResponse.json({ error: "ASR_FAILED" }, { status: 502 });
    }
    if (!text) return NextResponse.json({ error: "EMPTY_TRANSCRIPT" }, { status: 400 });

    // Keep the transcript search-friendly: trim to 60 chars, drop trailing fillers
    text = text.slice(0, 60).replace(/[\u0964\u0965.。?؟!]+$/g, "").trim();
    return NextResponse.json({ ok: true, text });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "SERVER_ERROR" }, { status: 500 });
  }
}
