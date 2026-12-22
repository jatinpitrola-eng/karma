import { NextRequest, NextResponse } from "next/server";
import { getZAI, supportSystemPrompt } from "@/lib/ai";
import type { ChatMessage } from "@/lib/ai-types";

export const runtime = "nodejs";
export const maxDuration = 60;

// POST /api/support/voice — KARMA AI voice call turn:
//   mic WAV (base64) → ASR → LLM → TTS → { transcript, reply, audio(base64 wav) }
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const audio = typeof body?.audio === "string" ? body.audio : "";
    if (!audio || audio.length < 200) return NextResponse.json({ error: "NO_AUDIO" }, { status: 400 });
    if (audio.length > 12_000_000) return NextResponse.json({ error: "AUDIO_TOO_LARGE" }, { status: 413 });

    const lang = ["en", "hi", "gu"].includes(body?.lang) ? body.lang : "en";
    const history: ChatMessage[] = Array.isArray(body?.history)
      ? body.history.slice(-8).map((m: ChatMessage) => ({
          role: m?.role === "user" ? "user" : "assistant",
          content: String(m?.content ?? "").slice(0, 800),
        }))
      : [];

    const zai = await getZAI();

    // 1) Speech → text
    let transcript = "";
    try {
      const asr = await zai.audio.asr.create({ file_base64: audio });
      transcript = String(asr?.text ?? "").trim();
    } catch (e) {
      console.error("support/voice ASR error:", e);
    }
    if (!transcript) {
      return NextResponse.json({ transcript: "", reply: null, audio: null, noSpeech: true });
    }

    // 2) Think (voice-tuned prompt keeps replies to 2 short sentences)
    history.push({ role: "user", content: transcript });
    const system = supportSystemPrompt(lang, { voice: true, userName: body?.userName ? String(body.userName).slice(0, 40) : null });
    const completion = await zai.chat.completions.create({
      messages: [{ role: "assistant" as const, content: system }, ...history],
      thinking: { type: "disabled" },
    });
    const reply = completion?.choices?.[0]?.message?.content?.trim();
    if (!reply) return NextResponse.json({ transcript, reply: null, audio: null, error: "AI_UNAVAILABLE" }, { status: 502 });

    // 3) Speak (TTS input limit: 1024 chars)
    const spoken = reply.slice(0, 950);
    const tts = await zai.audio.tts.create({
      input: spoken,
      voice: "tongtong",
      speed: 1.0,
      response_format: "wav",
      stream: false,
    });
    const buf = Buffer.from(new Uint8Array(await tts.arrayBuffer()));
    if (!buf.length) return NextResponse.json({ transcript, reply, audio: null, error: "TTS_EMPTY" }, { status: 502 });

    return NextResponse.json({ transcript, reply, audio: buf.toString("base64"), noSpeech: false });
  } catch (e) {
    console.error("support/voice error:", e);
    return NextResponse.json({ error: "AI_UNAVAILABLE" }, { status: 502 });
  }
}
