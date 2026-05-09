"use client";
import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Play, Pause, SkipBack, SkipForward, RotateCcw, Timer, Subtitles } from "lucide-react";
import { setPlaybackRate, splitChunks, speakText, stopSpeaking } from "@/lib/tts";
import { SubtitlePanel, type SubtitleItem } from "@/components/diary/subtitle-panel";

const LANG_FLAGS: Record<string, string> = {
  en: "🇬🇧", ja: "🇯🇵", ko: "🇰🇷", es: "🇪🇸",
  fr: "🇫🇷", de: "🇩🇪", it: "🇮🇹", pt: "🇵🇹",
  ru: "🇷🇺", ar: "🇸🇦", th: "🇹🇭", zh: "🇨🇳",
};
const LANG_COLORS: Record<string, string> = {
  en: "#4F9CF9", ja: "#FF6B6B", ko: "#5ECBAA", es: "#FFB347",
  fr: "#A78BFA", de: "#F87171", it: "#34D399", pt: "#60A5FA",
  ru: "#FBBF24", ar: "#F472B6", th: "#818CF8",
};

export interface PodcastTranslation {
  langCode: string;
  langName: string;
  translatedText: string;
  translationId: number;
}
interface Props {
  translations: PodcastTranslation[];
  onClose: () => void;
  defaultRate?: number;
}

const RATES = [0.75, 1.0, 1.25, 1.5, 2.0];
const SPRING = { type: "spring" as const, stiffness: 360, damping: 38 };

function readDefaultRate(fallback: number): number {
  if (typeof window === "undefined") return fallback;
  const v = parseFloat(localStorage.getItem("lingua_default_tts_rate") ?? "");
  return isNaN(v) ? fallback : v;
}

export function PodcastPlayer({ translations, onClose, defaultRate = 1 }: Props) {
  // ─── UI state ──────────────────────────────────────────────────────────
  const [selectedLangs, setSelectedLangs] = useState<Set<string>>(
    () => new Set(translations.map((t) => t.langCode))
  );
  const [playing, setPlaying] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [rate, setRate] = useState(() => readDefaultRate(defaultRate));
  const [loop, setLoop] = useState(false);
  const [timerMins, setTimerMins] = useState(0);
  const [timerLeft, setTimerLeft] = useState<number | null>(null);
  const [showSubtitle, setShowSubtitle] = useState(false);
  const [currentSentenceIdx, setCurrentSentenceIdx] = useState(0);
  // Blind mode state (owned by player, passed to SubtitlePanel)
  const [blindMode, setBlindMode] = useState(false);
  const [blindRepeat, setBlindRepeat] = useState(2);
  const [sentencePhase, setSentencePhase] = useState<"hidden" | "reveal" | "done">("done");
  const [loopRound, setLoopRound] = useState(0);
  // Tracks which sentences have been fully revealed this round — managed here so timing is exact
  const [revealedKeys, setRevealedKeys] = useState<Set<string>>(new Set());
  const blindModeRef = useRef(blindMode);
  const blindRepeatRef = useRef(blindRepeat);
  useEffect(() => { blindModeRef.current = blindMode; }, [blindMode]);
  useEffect(() => { blindRepeatRef.current = blindRepeat; }, [blindRepeat]);

  // ─── Refs — all mutable runtime state lives here ───────────────────────
  // These never cause stale-closure issues because they're always read by ref.
  const cancelRef   = useRef<(() => void) | null>(null);
  const timerRef    = useRef<NodeJS.Timeout | null>(null);
  const rateRef     = useRef(rate);
  const loopRef     = useRef(loop);
  const timerMinsRef = useRef(timerMins);
  // Keep a mutable snapshot of the current filtered playlist
  const playlistRef = useRef<PodcastTranslation[]>([]);

  // Sync refs when state changes
  useEffect(() => { rateRef.current = rate; }, [rate]);
  useEffect(() => { loopRef.current = loop; }, [loop]);
  useEffect(() => { timerMinsRef.current = timerMins; }, [timerMins]);

  const playlist = translations.filter((t) => selectedLangs.has(t.langCode));
  useEffect(() => { playlistRef.current = playlist; }, [playlist]);

  // Unique languages for UI display (deduplicated by langCode)
  const uniqueLangs: Array<{ langCode: string; langName: string }> = [];
  const seenLangs = new Set<string>();
  for (const t of translations) {
    if (!seenLangs.has(t.langCode)) {
      seenLangs.add(t.langCode);
      uniqueLangs.push({ langCode: t.langCode, langName: t.langName });
    }
  }

  // ─── Timer helpers ─────────────────────────────────────────────────────
  function clearTimerFn() {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    setTimerLeft(null);
  }

  function startTimerFn(secs: number) {
    clearTimerFn();
    if (secs <= 0) return;
    setTimerLeft(secs);
    timerRef.current = setInterval(() => {
      setTimerLeft((prev) => {
        if (prev === null || prev <= 1) {
          // Time's up — stop playback
          stopAll();
          return null;
        }
        return prev - 1;
      });
    }, 1000);
  }

  // ─── Core stop ─────────────────────────────────────────────────────────
  function stopAll() {
    if (cancelRef.current) { cancelRef.current(); cancelRef.current = null; }
    clearTimerFn();
    setPlaying(false);
    setCurrentIdx(0);
    setCurrentSentenceIdx(0);
    setSentencePhase("done");
    setLoopRound(0);
    setRevealedKeys(new Set());
  }

  // ─── Core start — reads all config from refs, no stale closures ────────
  function startFrom(fromIdx: number) {
    const pl = playlistRef.current;
    if (pl.length === 0) return;
    if (cancelRef.current) { cancelRef.current(); cancelRef.current = null; }

    const r = rateRef.current;
    setPlaying(true);
    setCurrentIdx(fromIdx);
    setSentencePhase("done");

    // Build flat sentence list
    type SentTask = { itemIdx: number; sentIdx: number; text: string; langCode: string };

    let cancelled = false;
    const cancel = () => { cancelled = true; stopSpeaking(); };
    cancelRef.current = cancel;

    async function runBlind() {
      // Build sentence tasks starting from fromIdx
      const tasks: SentTask[] = [];
      for (let i = fromIdx; i < pl.length; i++) {
        const chunks = splitChunks(pl[i].translatedText);
        chunks.forEach((chunk, ci) => tasks.push({ itemIdx: i, sentIdx: ci, text: chunk, langCode: pl[i].langCode }));
      }

      // Set the phase of the very first sentence BEFORE any await,
      // so React renders it correctly on the first paint
      if (tasks.length > 0) {
        const first = tasks[0];
        setCurrentIdx(first.itemIdx);
        setCurrentSentenceIdx(first.sentIdx);
        const firstRepeats = blindModeRef.current ? blindRepeatRef.current : 0;
        setSentencePhase(firstRepeats > 0 ? "hidden" : (blindModeRef.current ? "reveal" : "done"));
      }

      for (const task of tasks) {
        if (cancelled) return;
        setCurrentIdx(task.itemIdx);
        setCurrentSentenceIdx(task.sentIdx);

        const repeats = blindModeRef.current ? blindRepeatRef.current : 0;

        // Hidden repeat passes
        for (let rep = 0; rep < repeats; rep++) {
          if (cancelled) return;
          setSentencePhase("hidden");
          await new Promise<void>((resolve) => {
            const c = speakText(task.text, task.langCode, rateRef.current, resolve);
            // Store so stopAll can cancel mid-sentence
            cancelRef.current = () => { cancelled = true; c(); resolve(); };
          });
        }

        if (cancelled) return;

        // Reveal pass (or normal pass if not blind)
        setSentencePhase(blindModeRef.current ? "reveal" : "done");
        await new Promise<void>((resolve) => {
          const c = speakText(task.text, task.langCode, rateRef.current, resolve);
          cancelRef.current = () => { cancelled = true; c(); resolve(); };
        });

        if (cancelled) return;
        // Mark this sentence as permanently revealed right now, before moving to next
        setRevealedKeys((prev) => new Set(prev).add(`${task.itemIdx}-${task.sentIdx}`));
        setSentencePhase("done");
      }

      // All sentences done
      if (!cancelled) {
        if (loopRef.current) {
          setLoopRound((r) => r + 1);
          setRevealedKeys(new Set()); // reset for new round
          startFrom(0);
        } else {
          setPlaying(false);
          setSentencePhase("done");
          clearTimerFn();
        }
      }
    }

    runBlind();
    startTimerFn(timerMinsRef.current * 60);
  }

  // ─── Controls ──────────────────────────────────────────────────────────
  function handleTogglePlay() {
    if (playing) { stopAll(); }
    else { startFrom(0); }
  }

  function handleSkipNext() {
    if (!playing) return;
    const next = currentIdx + 1;
    if (next >= playlist.length) return;
    startFrom(next);
  }

  function handleSkipPrev() {
    if (!playing) return;
    startFrom(Math.max(0, currentIdx - 1));
  }

  function handleRateChange(newRate: number) {
    setRate(newRate);
    rateRef.current = newRate;
    if (playing) {
      // Apply immediately to current audio without restarting
      setPlaybackRate(newRate);
      // Also update rateRef so future chunks use the new rate
    }
  }

  function handleTimerChange(mins: number) {
    setTimerMins(mins);
    timerMinsRef.current = mins;
    if (playing) {
      // Restart countdown immediately
      clearTimerFn();
      startTimerFn(mins * 60);
    }
  }

  function toggleLang(langCode: string) {
    if (playing) stopAll();
    setCurrentIdx(0);
    setSelectedLangs((prev) => {
      const next = new Set(prev);
      if (next.has(langCode)) { if (next.size > 1) next.delete(langCode); }
      else next.add(langCode);
      return next;
    });
  }

  function toggleAll() {
    if (playing) stopAll();
    setCurrentIdx(0);
    setSelectedLangs((prev) =>
      prev.size === uniqueLangs.length
        ? new Set([uniqueLangs[0].langCode])
        : new Set(uniqueLangs.map((l) => l.langCode))
    );
  }

  // Cleanup on unmount
  useEffect(() => () => {
    if (cancelRef.current) { cancelRef.current(); cancelRef.current = null; }
    clearTimerFn();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Render helpers ────────────────────────────────────────────────────
  const currentItem = playlist[currentIdx];
  const currentColor = currentItem ? (LANG_COLORS[currentItem.langCode] ?? "#3D8B6E") : "#3D8B6E";

  function formatTime(secs: number) {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  }

  const [collapsed, setCollapsed] = useState(false);

  return (
    <>
      {/* Backdrop — only dims, does NOT stop playback or close */}
      {!collapsed && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
          onClick={() => setCollapsed(true)} />
      )}

      <motion.div
        initial={{ y: "100%" }} animate={{ y: collapsed ? "calc(100% - 72px)" : 0 }} exit={{ y: "100%" }}
        transition={SPRING}
        className="fixed bottom-0 left-0 right-0 bg-[var(--color-text-primary)] text-white rounded-t-3xl z-50 flex flex-col"
        style={{ maxHeight: "94svh", paddingBottom: collapsed ? 0 : "calc(env(safe-area-inset-bottom) + 64px)" }}
      >
        {/* Handle — tap to toggle collapsed/expanded */}
        <div className="flex justify-center pt-3 pb-1 flex-shrink-0 cursor-pointer"
          onClick={() => setCollapsed((v) => !v)}>
          <div className="w-10 h-1 rounded-full bg-white/20" />
        </div>

        {/* Mini-bar shown when collapsed */}
        {collapsed && (
          <div className="flex items-center justify-between px-5 pb-3 pt-1"
            onClick={() => setCollapsed(false)}>
            <div className="flex items-center gap-3">
              <motion.button whileTap={{ scale: 0.9 }}
                onClick={(e) => { e.stopPropagation(); handleTogglePlay(); }}
                className="w-9 h-9 rounded-full flex items-center justify-center"
                style={{ backgroundColor: "var(--color-primary)" }}>
                {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </motion.button>
              <div>
                <p className="text-xs font-semibold text-white/80">
                  {playlist[currentIdx]?.langName ?? "播客"}
                </p>
                <p className="text-[10px] text-white/40">
                  {playing ? "播放中…" : "已暂停"} · 上滑展开
                </p>
              </div>
            </div>
            <motion.button whileTap={{ scale: 0.88 }}
              onClick={(e) => { e.stopPropagation(); stopAll(); onClose(); }}
              className="w-8 h-8 flex items-center justify-center rounded-full bg-white/10 text-white/50">
              <X className="w-3.5 h-3.5" />
            </motion.button>
          </div>
        )}

        {/* Full content — hidden when collapsed */}
        {!collapsed && (
          <>

        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-2 pb-4 flex-shrink-0 border-b border-white/10">
          <div>
            <h2 className="font-[family:var(--font-heading)] font-semibold text-base">语音播客</h2>
            <p className="text-xs text-white/50 mt-0.5">多语种连续朗读</p>
          </div>
          <motion.button whileTap={{ scale: 0.88 }}
            onClick={() => { stopAll(); onClose(); }}
            className="w-9 h-9 flex items-center justify-center rounded-full bg-white/10 text-white/60">
            <X className="w-4 h-4" />
          </motion.button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto hide-scrollbar px-6 py-5 space-y-6">

          {/* Now playing */}
          <AnimatePresence>
            {playing && currentItem && (
              <motion.div
                initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                className="rounded-2xl p-4 flex items-center gap-3"
                style={{ backgroundColor: `${currentColor}20`, borderLeft: `3px solid ${currentColor}` }}
              >
                <div className="flex gap-0.5 items-end h-5 flex-shrink-0">
                  {[0, 1, 2].map((i) => (
                    <motion.div key={i} className="w-1.5 rounded-full"
                      style={{ backgroundColor: currentColor }}
                      animate={{ height: [8, 20, 8] }}
                      transition={{ duration: 0.5, delay: i * 0.15, repeat: Infinity }} />
                  ))}
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-xs text-white/50">正在播放</span>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-sm">{LANG_FLAGS[currentItem.langCode] ?? "🌐"}</span>
                    <span className="text-sm font-semibold">{currentItem.langName}</span>
                    <span className="text-xs text-white/40">{currentIdx + 1}/{playlist.length}</span>
                  </div>
                </div>
                {timerLeft !== null && (
                  <div className="flex items-center gap-1 text-xs text-white/50 flex-shrink-0">
                    <Timer className="w-3 h-3" />
                    <span className="font-mono">{formatTime(timerLeft)}</span>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Language chips — one per language, controls all diary entries of that language */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold tracking-widest text-white/40 uppercase">选择语种</span>
              <button onClick={toggleAll} className="text-xs text-[var(--color-secondary)] hover:text-white transition-colors">
                {selectedLangs.size === uniqueLangs.length ? "取消全选" : "全选"}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {uniqueLangs.map((lang) => {
                const active = selectedLangs.has(lang.langCode);
                const color = LANG_COLORS[lang.langCode] ?? "#94A3B8";
                return (
                  <motion.button key={lang.langCode} whileTap={{ scale: 0.92 }}
                    onClick={() => toggleLang(lang.langCode)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all"
                    style={{
                      backgroundColor: active ? `${color}25` : "rgba(255,255,255,0.06)",
                      borderColor: active ? color : "rgba(255,255,255,0.12)",
                      color: active ? color : "rgba(255,255,255,0.4)",
                    }}>
                    <span>{LANG_FLAGS[lang.langCode] ?? "🌐"}</span>
                    <span>{lang.langName}</span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Speed */}
          <div>
            <span className="text-xs font-bold tracking-widest text-white/40 uppercase block mb-3">
              语速
              {playing && <span className="text-[var(--color-secondary)] normal-case tracking-normal font-normal ml-2">· 点击即时生效</span>}
            </span>
            <div className="flex gap-2 flex-wrap">
              {RATES.map((r) => (
                <motion.button key={r} whileTap={{ scale: 0.9 }}
                  onClick={() => handleRateChange(r)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all"
                  style={{
                    backgroundColor: rate === r ? "var(--color-primary)" : "rgba(255,255,255,0.07)",
                    borderColor: rate === r ? "var(--color-primary)" : "rgba(255,255,255,0.12)",
                    color: rate === r ? "white" : "rgba(255,255,255,0.55)",
                  }}>
                  {r === 1 ? "1x" : `${r}x`}
                </motion.button>
              ))}
            </div>
          </div>

          {/* Timer */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold tracking-widest text-white/40 uppercase">定时关闭</span>
              <span className={`text-xs font-semibold ${timerLeft !== null ? "text-[var(--color-secondary)] font-mono" : timerMins > 0 ? "text-white/60" : "text-white/25"}`}>
                {timerLeft !== null ? formatTime(timerLeft) : timerMins === 0 ? "关闭" : `${timerMins} 分钟`}
              </span>
            </div>
            <input type="range" min={0} max={60} step={1} value={timerMins}
              onChange={(e) => handleTimerChange(parseInt(e.target.value))}
              className="w-full h-1.5 rounded-full appearance-none cursor-pointer"
              style={{ background: `linear-gradient(to right, var(--color-primary) ${timerMins / 60 * 100}%, rgba(255,255,255,0.15) ${timerMins / 60 * 100}%)` }} />
            <div className="flex justify-between mt-1.5 text-[10px] text-white/25 select-none">
              <span>关</span><span>15分</span><span>30分</span><span>45分</span><span>1小时</span>
            </div>
          </div>

          {/* Loop */}
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-bold tracking-widest text-white/40 uppercase block">循环播放</span>
              <span className="text-xs text-white/25 mt-0.5 block">播完后重新开始</span>
            </div>
            <motion.button whileTap={{ scale: 0.9 }} onClick={() => { setLoop((v) => !v); loopRef.current = !loopRef.current; }}
              className="px-4 py-1.5 rounded-lg text-xs font-semibold border transition-all flex items-center gap-1.5"
              style={{
                backgroundColor: loop ? "var(--color-primary)" : "rgba(255,255,255,0.07)",
                borderColor: loop ? "var(--color-primary)" : "rgba(255,255,255,0.12)",
                color: loop ? "white" : "rgba(255,255,255,0.55)",
              }}>
              <RotateCcw className="w-3 h-3" />{loop ? "开" : "关"}
            </motion.button>
          </div>
        </div>

        {/* Subtitle panel — sits above controls inside the player sheet */}
        <AnimatePresence>
          {showSubtitle && (
            <SubtitlePanel
              items={playlist.map((t): SubtitleItem => ({
                langCode: t.langCode,
                langName: t.langName,
                translatedText: t.translatedText,
              }))}
              currentItemIdx={currentIdx}
              currentSentenceIdx={currentSentenceIdx}
              playing={playing}
              rate={rate}
              blindMode={blindMode}
              onBlindModeChange={(v) => {
                setBlindMode(v);
                blindModeRef.current = v;
                if (!v) setSentencePhase("done");
              }}
              blindRepeat={blindRepeat}
              onBlindRepeatChange={(v) => {
                setBlindRepeat(v);
                blindRepeatRef.current = v;
              }}
              sentencePhase={sentencePhase}
              revealedKeys={revealedKeys}
              loopRound={loopRound}
              onClose={() => setShowSubtitle(false)}
            />
          )}
        </AnimatePresence>

        {/* Controls */}
        <div className="flex-shrink-0 px-6 pb-4 border-t border-white/10 pt-4 flex items-center justify-center gap-4">
          <motion.button whileTap={{ scale: 0.88 }} onClick={handleSkipPrev}
            disabled={!playing || currentIdx === 0}
            className="w-12 h-12 flex items-center justify-center rounded-full bg-white/10 disabled:opacity-30">
            <SkipBack className="w-5 h-5" />
          </motion.button>
          <motion.button whileTap={{ scale: 0.92 }} onClick={handleTogglePlay}
            disabled={playlist.length === 0}
            className="w-16 h-16 flex items-center justify-center rounded-full shadow-lg disabled:opacity-30"
            style={{ backgroundColor: "var(--color-primary)" }}>
            {playing ? <Pause className="w-7 h-7" /> : <Play className="w-7 h-7 ml-0.5" />}
          </motion.button>
          <motion.button whileTap={{ scale: 0.88 }} onClick={handleSkipNext}
            disabled={!playing || currentIdx >= playlist.length - 1}
            className="w-12 h-12 flex items-center justify-center rounded-full bg-white/10 disabled:opacity-30">
            <SkipForward className="w-5 h-5" />
          </motion.button>
          {/* Subtitle toggle */}
          <motion.button whileTap={{ scale: 0.88 }}
            onClick={() => setShowSubtitle((v) => !v)}
            className={`w-12 h-12 flex items-center justify-center rounded-full transition-colors ${
              showSubtitle ? "bg-[var(--color-primary)]" : "bg-white/10"
            }`}>
            <Subtitles className="w-5 h-5" />
          </motion.button>
        </div>
        </>
        )}
      </motion.div>
    </>
  );
}
