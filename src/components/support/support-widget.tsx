"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Headset, X, Mic, PhoneOff, MicOff, Keyboard, Send, Volume2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useSession } from "@/lib/store";
import { floatChunksToWavBlob, blobToBase64 } from "@/lib/wav-client";
import type { ChatMessage } from "@/lib/ai-types";

type Phase = "chat" | "connecting" | "listening" | "thinking" | "speaking" | "micError";
type Msg = ChatMessage & { id: number };

const NAVY = "bg-[radial-gradient(ellipse_90%_70%_at_50%_30%,#1b3a6b_0%,#10254f_46%,#08142c_100%)]";

export function SupportWidget() {
  const { t, lang } = useI18n();
  const me = useSession((s) => s.me);

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"chat" | "call">("chat");
  const [phase, setPhase] = useState<Phase>("chat");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [muted, setMuted] = useState(false);
  const [secs, setSecs] = useState(0);
  const [caption, setCaption] = useState<{ you?: string; ai?: string }>({});
  const [noSpeechHint, setNoSpeechHint] = useState(false);

  const historyRef = useRef<ChatMessage[]>([]);
  const idRef = useRef(0);
  const modeRef = useRef(mode);
  const openRef = useRef(open);
  const mutedRef = useRef(false);
  const chunksRef = useRef<Float32Array[]>([]);
  const startedAtRef = useRef(0);
  const lastLoudAtRef = useRef(0);
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const playingRef = useRef<HTMLAudioElement | null>(null);
  const sendingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const push = useCallback((role: "user" | "assistant", content: string) => {
    historyRef.current = [...historyRef.current, { role, content }].slice(-16);
    setMsgs((m) => [...m, { role, content, id: ++idRef.current }]);
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ top: 1e6, behavior: "smooth" }));
  }, []);

  // open from anywhere: window.dispatchEvent(new CustomEvent("pk-support-open", {detail:{call:true}}))
  useEffect(() => {
    const onOpen = (e: Event) => {
      const call = Boolean((e as CustomEvent).detail?.call);
      setOpen(true);
      setMode(call ? "call" : "chat");
      if (call) startCall();
    };
    window.addEventListener("pk-support-open", onOpen);
    return () => window.removeEventListener("pk-support-open", onOpen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- chat ----
  const sendChat = useCallback(async () => {
    const message = input.trim();
    if (!message || busy) return;
    setInput("");
    push("user", message);
    setBusy(true);
    try {
      const res = await fetch("/api/support/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          lang,
          history: historyRef.current.slice(0, -1),
          userName: me?.name || null,
        }),
      });
      const d = await res.json();
      push("assistant", d.reply || t("support.error"));
    } catch {
      push("assistant", t("support.error"));
    } finally {
      setBusy(false);
    }
  }, [input, busy, push, lang, me?.name, t]);

  // ---- voice call pipeline ----
  const cleanupAudio = useCallback(() => {
    try {
      processorRef.current?.disconnect();
    } catch {}
    try {
      ctxRef.current?.close();
    } catch {}
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    processorRef.current = null;
    ctxRef.current = null;
    streamRef.current = null;
  }, []);

  const stopListening = useCallback(() => {
    cleanupAudio();
  }, [cleanupAudio]);

  const voiceTurn = useCallback(
    async (audioB64: string) => {
      setPhase("thinking");
      try {
        const res = await fetch("/api/support/voice", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            audio: audioB64,
            lang,
            history: historyRef.current,
            userName: me?.name || null,
          }),
        });
        const d = await res.json();
        if (d?.noSpeech || !d?.transcript) {
          setCaption({ ai: t("support.noSpeech") });
          setNoSpeechHint(true);
          if (modeRef.current === "call") setTimeout(() => { if (modeRef.current === "call") startListening(); }, 900);
          return;
        }
        setNoSpeechHint(false);
        setCaption({ you: d.transcript, ai: d.reply || "" });
        if (d.reply) push("assistant", d.reply);
        if (d.audio) {
          const a = new Audio(`data:audio/wav;base64,${d.audio}`);
          playingRef.current = a;
          a.onended = () => {
            playingRef.current = null;
            if (modeRef.current === "call" && openRef.current) startListening();
          };
          setPhase("speaking");
          await a.play().catch(() => {
            // autoplay guard — fall back to listening
            if (modeRef.current === "call" && openRef.current) startListening();
          });
        } else if (modeRef.current === "call" && openRef.current) {
          startListening();
        }
      } catch {
        setPhase("micError");
        setCaption({ ai: t("support.error") });
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    },
    [lang, me?.name, push, t],
  );

  const startListening = useCallback(() => {
    if (modeRef.current !== "call" || !openRef.current || sendingRef.current) return;
    setPhase("listening");
    setCaption((c) => ({ ai: c.ai }));
    chunksRef.current = [];
    startedAtRef.current = Date.now();
    lastLoudAtRef.current = Date.now();

    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        streamRef.current = stream;
        if (modeRef.current !== "call" || !openRef.current) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        const ctx = new AudioContext({ sampleRate: 16000 });
        ctxRef.current = ctx;
        await ctx.resume();
        const source = ctx.createMediaStreamSource(stream);
        const processor = ctx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;
        processor.onaudioprocess = (e) => {
          if (mutedRef.current || sendingRef.current) return;
          const ch = e.inputBuffer.getChannelData(0);
          chunksRef.current.push(new Float32Array(ch));
          let sum = 0;
          for (let i = 0; i < ch.length; i++) sum += ch[i] * ch[i];
          if (Math.sqrt(sum / ch.length) > 0.018) lastLoudAtRef.current = Date.now();
          const dur = (Date.now() - startedAtRef.current) / 1000;
          const silence = (Date.now() - lastLoudAtRef.current) / 1000;
          if ((dur > 1.1 && silence > 1.6) || dur > 10) {
            if (sendingRef.current) return;
            sendingRef.current = true;
            const rate = ctx.sampleRate;
            const chunks = chunksRef.current;
            chunksRef.current = [];
            cleanupAudio();
            (async () => {
              const blob = floatChunksToWavBlob(chunks, rate);
              const b64 = await blobToBase64(blob);
              sendingRef.current = false;
              voiceTurn(b64);
            })();
          }
        };
        source.connect(processor);
        processor.connect(ctx.destination);
      } catch {
        setPhase("micError");
        setCaption({ ai: t("support.micDenied") });
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cleanupAudio, t, voiceTurn]);

  const startCall = useCallback(() => {
    setMuted(false);
    mutedRef.current = false;
    setSecs(0);
    setNoSpeechHint(false);
    setCaption({ ai: t("support.callIntro") });
    setMode("call");
    setPhase("connecting");
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => setSecs((s) => s + 1), 1000);
    setTimeout(() => {
      if (modeRef.current === "call" && openRef.current) startListening();
    }, 1200);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, startListening]);

  const endCall = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    playingRef.current?.pause();
    playingRef.current = null;
    stopListening();
    setMode("chat");
    setPhase("chat");
    setCaption({});
  }, [stopListening]);

  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
    playingRef.current?.pause();
    stopListening();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleMute = () => {
    setMuted((m) => {
      mutedRef.current = !m;
      return !m;
    });
  };

  const mmss = `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;
  const chips = ["support.q1", "support.q2", "support.q3", "support.q4"] as const;

  return (
    <>
      {/* floating help button */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          aria-label={t("support.open")}
          className="fixed bottom-[148px] right-3 z-40 flex h-12 items-center gap-2 rounded-full bg-fk-blue pl-1.5 pr-4 shadow-fk-lift transition-transform active:scale-95"
        >
          <span className="relative grid h-9 w-9 place-items-center rounded-full bg-[#0E2148] ring-1.5 ring-[#C9A227]/80">
            <img src="/images/karma-medal-192.png" alt="" className="h-7 w-7 rounded-full object-cover" draggable={false} />
            <span className="absolute -inset-0.5 rounded-full border border-[#C9A227]/50 pulse-ring" aria-hidden />
          </span>
          <span className="text-xs font-bold text-white">{t("support.open")}</span>
          <Headset className="h-4 w-4 text-fk-yellow" />
        </button>
      )}

      {/* chat panel */}
      {open && mode === "chat" && (
        <div className="support-panel fixed inset-x-2 bottom-2 z-50 flex h-[68vh] max-h-[560px] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl sm:inset-x-auto sm:bottom-3 sm:right-3 sm:w-[380px]">
          <div className={`flex items-center gap-2.5 p-3 ${NAVY}`}>
            <span className="grid h-10 w-10 place-items-center rounded-full bg-black/30 ring-1.5 ring-[#C9A227]/80">
              <img src="/images/karma-medal-192.png" alt="KARMA" className="h-8 w-8 rounded-full object-cover" draggable={false} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-white">{t("support.title")}</p>
              <p className="flex items-center gap-1.5 text-[11px] text-emerald-300">
                <span className="live-dot h-1.5 w-1.5" aria-hidden /> {t("support.online")}
              </p>
            </div>
            <button onClick={startCall} aria-label={t("support.callNow")} className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20">
              <Volume2 className="h-4.5 w-4.5" />
            </button>
            <button onClick={() => setOpen(false)} aria-label={t("common.close")} className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20">
              <X className="h-4.5 w-4.5" />
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 space-y-2.5 overflow-y-auto bg-fk-bg p-3">
            <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-card px-3 py-2 text-[13px] leading-relaxed text-fk-text shadow-fk">
              {t("support.greeting")}
            </div>
            {msgs.map((m) => (
              <div key={m.id} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div
                  className={
                    m.role === "user"
                      ? "max-w-[85%] rounded-2xl rounded-tr-sm bg-fk-blue px-3 py-2 text-[13px] leading-relaxed text-white shadow-fk"
                      : "max-w-[85%] rounded-2xl rounded-tl-sm bg-card px-3 py-2 text-[13px] leading-relaxed text-fk-text shadow-fk"
                  }
                >
                  {m.role === "assistant" && <p className="mb-0.5 text-[10px] font-bold uppercase tracking-wide text-fk-blue">{t("support.ai")}</p>}
                  {m.content}
                </div>
              </div>
            ))}
            {busy && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-tl-sm bg-card px-3 py-2 shadow-fk">
                  <span className="typing-dots" aria-label={t("common.loading")} />
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-border bg-card p-2">
            <div className="flex gap-1.5 overflow-x-auto pb-2 no-scrollbar">
              {chips.map((k) => (
                <button
                  key={k}
                  onClick={() => {
                    setInput(t(k));
                    setTimeout(sendChat, 30);
                  }}
                  className="shrink-0 rounded-full border border-fk-blue/40 bg-accent px-2.5 py-1 text-[11px] font-semibold text-fk-blue"
                >
                  {t(k)}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={startCall}
                aria-label={t("support.callNow")}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#0E2148] text-fk-yellow ring-1 ring-[#C9A227]/60"
              >
                <Mic className="h-4.5 w-4.5" />
              </button>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && sendChat()}
                placeholder={t("support.placeholder")}
                className="h-10 min-w-0 flex-1 rounded-full border border-border bg-fk-bg px-3.5 text-[13px] text-fk-text outline-none focus:ring-2 focus:ring-fk-blue/40"
                aria-label={t("support.placeholder")}
              />
              <button
                onClick={sendChat}
                disabled={busy || !input.trim()}
                aria-label={t("support.send")}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-fk-blue text-white disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI call overlay */}
      {open && mode !== "chat" && (
        <div className={`fixed inset-0 z-[70] flex flex-col items-center justify-between px-6 py-8 ${NAVY}`}>
          <div className="text-center karma-rise">
            <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-[#C9A227]">KARMA</p>
            <p className="mt-1 text-sm font-semibold text-white/90">{t("support.callTitle")}</p>
            <p className="mt-0.5 font-mono text-xs text-white/60">{mmss}</p>
          </div>

          <div className="relative grid place-items-center">
            <span className={`absolute h-44 w-44 rounded-full border border-[#C9A227]/40 call-ring-1`} aria-hidden />
            <span className={`absolute h-44 w-44 rounded-full border border-[#C9A227]/25 call-ring-2`} aria-hidden />
            {phase !== "micError" ? (
              <button
                onClick={() => phase === "listening" && stopListening()}
                aria-label={phase === "listening" ? t("support.tapToStop") : "KARMA AI"}
                className="relative grid h-32 w-32 place-items-center rounded-full ring-2 ring-[#C9A227]/80 karma-medal"
              >
                <img src="/images/karma-medal.png" alt="KARMA AI" className="h-32 w-32 rounded-full object-cover" draggable={false} />
                {(phase === "listening" || phase === "speaking") && (
                  <span className="absolute -inset-3 rounded-full border-2 border-[#C9A227]/50 pulse-ring" aria-hidden />
                )}
              </button>
            ) : (
              <div className="grid h-32 w-32 place-items-center rounded-full bg-white/10 text-5xl ring-2 ring-[#C9A227]/80">🎙️</div>
            )}
          </div>

          <div className="min-h-28 w-full max-w-sm text-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#C9A227]">
              {phase === "connecting" && t("support.connect")}
              {phase === "listening" && t("support.listen")}
              {phase === "thinking" && t("support.think")}
              {phase === "speaking" && t("support.speak")}
              {phase === "micError" && t("support.micDenied")}
            </p>
            {caption.you && <p className="mt-2 text-sm text-white/70">“{caption.you}”</p>}
            {caption.ai && <p className="mt-1 text-[15px] font-medium leading-relaxed text-white">{caption.ai}</p>}
            {noSpeechHint && phase === "listening" && <p className="mt-1 text-xs text-white/60">{t("support.tapToTalk")}</p>}
            {phase === "micError" && (
              <button onClick={() => { setMode("chat"); setPhase("chat"); }} className="mt-3 rounded-full bg-white/10 px-4 py-2 text-xs font-bold text-white">
                <Keyboard className="mr-1 inline h-3.5 w-3.5" /> {t("support.backToChat")}
              </button>
            )}
          </div>

          <div className="flex items-center gap-7">
            <button
              onClick={toggleMute}
              aria-label={muted ? t("support.unmute") : t("support.mute")}
              className={`grid h-13 w-13 place-items-center rounded-full text-white transition-colors ${muted ? "bg-white text-[#0E2148]" : "bg-white/10 hover:bg-white/20"}`}
              style={{ height: 52, width: 52 }}
            >
              {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
            <button
              onClick={endCall}
              aria-label={t("support.end")}
              className="grid place-items-center rounded-full bg-red-600 text-white shadow-lg transition-transform active:scale-95"
              style={{ height: 64, width: 64 }}
            >
              <PhoneOff className="h-6 w-6" />
            </button>
            <button
              onClick={endCall}
              aria-label={t("support.backToChat")}
              className="grid place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"
              style={{ height: 52, width: 52 }}
            >
              <Keyboard className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
