"use client";
import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft, Volume2, Send, BookOpen, Trash2,
  ChevronRight, RotateCcw, Pencil, RefreshCw,
  Radio, X, FileText,
} from "lucide-react";
import {
  getDiary, askQuestion, clearQaMessages, deleteQaPair,
  lookupWord, refreshGrammar, type DiaryWithTranslations, type TranslateResult,
} from "@/lib/api";
import { consumePendingResult } from "@/lib/deck-store";
import { speakText, stopSpeaking } from "@/lib/tts";
import { toast } from "sonner";
import { WordPopup } from "@/components/diary/word-popup";
import { ClickableText } from "@/components/diary/clickable-text";
import { usePodcast } from "@/lib/context/podcast-context";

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

interface WordInfo {
  word: string; pronunciation: string; meaning: string;
  partOfSpeech: string; examples: Array<{ original: string; translation: string }>;
}
interface QaMsg { role: "user" | "assistant"; content: string; }

/** Touch-based horizontal swipe — fires only on clear horizontal gestures */
function useTouchSwipe(onLeft: () => void, onRight: () => void, threshold = 44) {
  const sx = useRef<number | null>(null);
  const sy = useRef<number | null>(null);

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    sx.current = e.touches[0].clientX;
    sy.current = e.touches[0].clientY;
  }, []);

  const onTouchEnd = useCallback((e: React.TouchEvent) => {
    if (sx.current === null || sy.current === null) return;
    const dx = e.changedTouches[0].clientX - sx.current;
    const dy = e.changedTouches[0].clientY - sy.current;
    sx.current = null; sy.current = null;
    if (Math.abs(dy) > Math.abs(dx) * 0.8) return; // mostly vertical
    if (dx < -threshold) onLeft();
    else if (dx > threshold) onRight();
  }, [onLeft, onRight, threshold]);

  return { onTouchStart, onTouchEnd };
}

export default function DeckPageClient() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [data, setData] = useState<TranslateResult | null>(null);
  const [diaryData, setDiaryData] = useState<DiaryWithTranslations | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeCard, setActiveCard] = useState(0);
  const [swipeDir, setSwipeDir] = useState<1 | -1>(1);
  const [ttsPlaying, setTtsPlaying] = useState<number | null>(null);
  const [defaultRate, setDefaultRate] = useState(1);

  // Grammar per translationId (may be refreshed)
  const [grammarMap, setGrammarMap] = useState<Record<number, string | null>>({});
  const [grammarRefreshing, setGrammarRefreshing] = useState<Record<number, boolean>>({});

  const [wordInfo, setWordInfo] = useState<WordInfo | null>(null);
  const [wordLoading, setWordLoading] = useState(false);
  const [showWordPopup, setShowWordPopup] = useState(false);
  const [wordLangCode, setWordLangCode] = useState("en");
  const [wordLangName, setWordLangName] = useState("English");
  const [wordSourceText, setWordSourceText] = useState("");

  const [showSourcePopup, setShowSourcePopup] = useState(false);

  const { isOpen: podcastOpen, openPodcast } = usePodcast();

  const [qaMessages, setQaMessages] = useState<Record<number, QaMsg[]>>({});
  const [qaInput, setQaInput] = useState<Record<number, string>>({});
  const [qaStreaming, setQaStreaming] = useState<Record<number, boolean>>({});
  const [showQa, setShowQa] = useState<Record<number, boolean>>({});
  const [showGrammar, setShowGrammar] = useState<Record<number, boolean>>({});
  const [editingPair, setEditingPair] = useState<Record<number, number | null>>({});

  // Load default TTS rate from settings
  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = parseFloat(localStorage.getItem("lingua_default_tts_rate") ?? "1");
      if (!isNaN(saved)) setDefaultRate(saved);
    }
  }, []);

  useEffect(() => {
    const diaryId = id && id !== "undefined" ? parseInt(id) : null;
    if (diaryId) {
      const pending = consumePendingResult(diaryId);
      if (pending) {
        setData(pending);
        const initQa: Record<number, QaMsg[]> = {};
        const initGrammar: Record<number, boolean> = {};
        const initGrammarMap: Record<number, string | null> = {};
        pending.translations.forEach((t) => {
          initQa[t.translationId] = [];
          initGrammar[t.translationId] = true;
          initGrammarMap[t.translationId] = t.grammarNotes;
        });
        setQaMessages(initQa); setShowGrammar(initGrammar);
        setGrammarMap(initGrammarMap);
        setLoading(false);
        getDiary(diaryId).then((d) => {
          setDiaryData(d);
          const q2: Record<number, QaMsg[]> = {};
          const gm: Record<number, string | null> = {};
          d.translations.forEach((t) => {
            q2[t.id] = (t.qa ?? []).map((m) => ({ role: m.role, content: m.content }));
            gm[t.id] = t.grammarNotes;
          });
          setQaMessages((prev) => ({ ...q2, ...prev }));
          setGrammarMap((prev) => ({ ...gm, ...prev }));
        }).catch(() => {});
        return;
      }
    }
    if (diaryId) {
      getDiary(diaryId).then((d) => {
        setDiaryData(d);
        const initQa: Record<number, QaMsg[]> = {};
        const initGrammar: Record<number, boolean> = {};
        const gm: Record<number, string | null> = {};
        d.translations.forEach((t) => {
          initQa[t.id] = (t.qa ?? []).map((m) => ({ role: m.role, content: m.content }));
          initGrammar[t.id] = true;
          gm[t.id] = t.grammarNotes;
        });
        setQaMessages(initQa); setShowGrammar(initGrammar); setGrammarMap(gm);
      }).catch(() => {}).finally(() => setLoading(false));
    } else { setLoading(false); }
  }, [id]);

  const translations = data?.translations ?? diaryData?.translations?.map((t) => ({
    langCode: t.langCode, langName: t.langName, translatedText: t.translatedText,
    grammarNotes: t.grammarNotes, translationId: t.id,
  })) ?? [];
  const diaryContent = data?.diary?.content ?? diaryData?.content ?? "";
  const grammarCorrection = data?.grammarCorrection ?? diaryData?.grammarCorrection;
  const diaryGrammarNotes = data?.grammarNotes ?? diaryData?.grammarNotes;

  const goToCard = useCallback((next: number) => {
    if (next < 0 || next >= translations.length) return;
    setSwipeDir(next > activeCard ? 1 : -1);
    setActiveCard(next);
  }, [activeCard, translations.length]);

  const touchSwipe = useTouchSwipe(
    () => goToCard(activeCard + 1),
    () => goToCard(activeCard - 1),
  );

  const handleSpeak = (text: string, langCode: string, index: number) => {
    if (ttsPlaying === index) { stopSpeaking(); setTtsPlaying(null); return; }
    setTtsPlaying(index);
    speakText(text, langCode, defaultRate, () => setTtsPlaying(null));
  };

  const handleWordClick = async (word: string, langCode: string, langName: string, sentence: string) => {
    setWordInfo(null); setWordLangCode(langCode); setWordLangName(langName); setWordSourceText(sentence); setShowWordPopup(true); setWordLoading(true);
    try {
      const info = await lookupWord(word, langCode, langName, sentence);
      setWordInfo({ word, ...info });
      speakText(word, langCode, defaultRate);
    } catch { toast.error("查词失败，请重试"); setShowWordPopup(false); }
    finally { setWordLoading(false); }
  };

  const handleRefreshGrammar = async (translationId: number) => {
    setGrammarRefreshing((p) => ({ ...p, [translationId]: true }));
    try {
      const notes = await refreshGrammar(translationId);
      setGrammarMap((p) => ({ ...p, [translationId]: notes }));
      toast.success("语法精讲已刷新");
    } catch { toast.error("刷新失败，请重试"); }
    finally { setGrammarRefreshing((p) => ({ ...p, [translationId]: false })); }
  };

  const handleAskQuestion = async (translationId: number, overrideQ?: string, retryPairIdx?: number) => {
    const q = (overrideQ ?? qaInput[translationId])?.trim();
    if (!q) return;
    if (!overrideQ) setQaInput((p) => ({ ...p, [translationId]: "" }));
    setEditingPair((p) => ({ ...p, [translationId]: null }));
    if (typeof retryPairIdx === "number") {
      setQaMessages((p) => {
        const msgs = [...(p[translationId] ?? [])];
        msgs.splice(retryPairIdx * 2, 2);
        return { ...p, [translationId]: msgs };
      });
    }
    const userMsg: QaMsg = { role: "user", content: q };
    const assistantMsg: QaMsg = { role: "assistant", content: "" };
    setQaMessages((p) => ({ ...p, [translationId]: [...(p[translationId] ?? []), userMsg, assistantMsg] }));
    setQaStreaming((p) => ({ ...p, [translationId]: true }));
    let full = "";
    try {
      await askQuestion(translationId, q, (chunk) => {
        full += chunk;
        setQaMessages((p) => {
          const msgs = [...(p[translationId] ?? [])];
          const li = msgs.length - 1;
          if (msgs[li]?.role === "assistant") msgs[li] = { role: "assistant", content: full };
          return { ...p, [translationId]: msgs };
        });
      }, retryPairIdx);
    } catch { toast.error("提问失败"); }
    finally { setQaStreaming((p) => ({ ...p, [translationId]: false })); }
  };

  const handleDeletePair = async (translationId: number, pairIndex: number) => {
    try {
      await deleteQaPair(translationId, pairIndex);
      setQaMessages((p) => {
        const msgs = [...(p[translationId] ?? [])];
        msgs.splice(pairIndex * 2, 2);
        return { ...p, [translationId]: msgs };
      });
    } catch { toast.error("删除失败"); }
  };

  const handleClearQa = async (translationId: number) => {
    try {
      await clearQaMessages(translationId);
      setQaMessages((p) => ({ ...p, [translationId]: [] }));
      toast.success("已清空对话");
    } catch { toast.error("清空失败"); }
  };

  if (loading && !data) {
    return (
      <div className="min-h-svh flex items-center justify-center">
        <div className="flex gap-2">
          {[0,1,2].map((i) => (
            <motion.div key={i} className="w-3 h-3 rounded-full bg-[var(--color-primary)]"
              animate={{ y: [0,-10,0] }} transition={{ duration: 0.5, delay: i*0.1, repeat: Infinity }} />
          ))}
        </div>
      </div>
    );
  }
  if (!loading && !translations.length) {
    return (
      <div className="min-h-svh flex flex-col items-center justify-center gap-4">
        <p className="text-[var(--color-text-muted)] text-sm">找不到翻译内容</p>
        <motion.button whileTap={{ scale: 0.95 }} onClick={() => router.back()}
          className="px-6 py-2.5 bg-[var(--color-primary)] text-white rounded-2xl text-sm font-medium">返回</motion.button>
      </div>
    );
  }

  return (
    <div className="min-h-svh bg-[var(--color-accent)] flex flex-col overflow-hidden">
      {/* Back + actions toolbar */}
      <div className="absolute top-12 left-5 right-5 z-50 flex items-center justify-between pointer-events-none">
        <motion.button whileTap={{ scale: 0.9 }} onClick={() => router.back()}
          className="w-11 h-11 rounded-full bg-white/80 backdrop-blur border border-[var(--color-border)] text-[var(--color-text-primary)] flex items-center justify-center shadow-md pointer-events-auto">
          <ChevronLeft className="w-5 h-5" />
        </motion.button>
        <div className="flex gap-2 pointer-events-auto">
          {/* Podcast button */}
          <motion.button whileTap={{ scale: 0.9 }}
            onClick={() => openPodcast(translations)}
            className={`w-10 h-10 rounded-full backdrop-blur border flex items-center justify-center shadow-md relative transition-colors ${
              podcastOpen
                ? "bg-[var(--color-primary)] border-[var(--color-primary)] text-white"
                : "bg-white/80 border-[var(--color-border)] text-[var(--color-primary)]"
            }`}
            title="播客模式">
            <Radio className="w-4 h-4" />
          </motion.button>
        </div>
      </div>

      {/* Source text — clickable to expand */}
      {diaryContent && (
        <div className="pt-14 pb-2 px-5 md:px-8">
          <motion.div whileTap={{ scale: 0.98 }}
            onClick={() => setShowSourcePopup(true)}
            className="ml-14 bg-white/80 rounded-2xl px-4 py-2.5 border border-[var(--color-border)] max-w-xl cursor-pointer hover:bg-white/95 transition-colors">
            <p className="text-xs text-[var(--color-text-muted)] font-medium mb-0.5 tracking-wide flex items-center gap-1">
              原文
              {grammarCorrection && <span className="text-[var(--color-primary)]">· 已纠错</span>}
              <FileText className="w-3 h-3 ml-auto text-[var(--color-text-muted)]" />
            </p>
            <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed line-clamp-1" style={{ fontFamily: "var(--font-heading), serif" }}>
              {diaryContent}
            </p>
          </motion.div>
        </div>
      )}

      {/* Tabs + arrows */}
      <div className="px-5 pb-2 pt-1 flex items-center gap-2">
        <motion.button whileTap={{ scale: 0.85 }} onClick={() => goToCard(activeCard - 1)}
          className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${activeCard === 0 ? "opacity-25 pointer-events-none" : "bg-white/80 border border-[var(--color-border)]"}`}>
          <ChevronLeft className="w-4 h-4 text-[var(--color-text-secondary)]" />
        </motion.button>
        <div className="flex gap-2 overflow-x-auto hide-scrollbar flex-1">
          {translations.map((t, i) => {
            const color = LANG_COLORS[t.langCode] ?? "#94A3B8";
            return (
              <motion.button key={t.langCode} whileTap={{ scale: 0.92 }} onClick={() => goToCard(i)}
                className="flex items-center px-3 py-1.5 rounded-full text-xs font-semibold border transition-all shrink-0"
                style={{
                  backgroundColor: activeCard === i ? color : "rgba(255,255,255,0.85)",
                  borderColor: activeCard === i ? color : "var(--color-border)",
                  color: activeCard === i ? "white" : "var(--color-text-secondary)",
                }}>
                <span>{t.langName}</span>
              </motion.button>
            );
          })}
        </div>
        <motion.button whileTap={{ scale: 0.85 }} onClick={() => goToCard(activeCard + 1)}
          className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${activeCard === translations.length - 1 ? "opacity-25 pointer-events-none" : "bg-white/80 border border-[var(--color-border)]"}`}>
          <ChevronRight className="w-4 h-4 text-[var(--color-text-secondary)]" />
        </motion.button>
      </div>

      {/* Cards — touch swipe on header area */}
      <div className="flex-1 px-5 md:px-8 pb-8 md:pb-6">
        <AnimatePresence mode="wait" custom={swipeDir}>
          {translations.map((translation, i) => {
            if (i !== activeCard) return null;
            const color = LANG_COLORS[translation.langCode] ?? "#94A3B8";
            const msgs = qaMessages[translation.translationId] ?? [];
            const isStreaming = qaStreaming[translation.translationId] ?? false;
            const isGrammarOpen = showGrammar[translation.translationId] ?? true;
            const isQaOpen = showQa[translation.translationId] ?? false;
            const pairCount = Math.floor(msgs.length / 2);
            const editingIdx = editingPair[translation.translationId] ?? null;
            const grammarNotes = grammarMap[translation.translationId] ?? translation.grammarNotes;
            const isRefreshingGrammar = grammarRefreshing[translation.translationId] ?? false;

            return (
              <motion.div key={translation.langCode} custom={swipeDir}
                variants={{
                  enter: (d: number) => ({ opacity: 0, x: d * 50 }),
                  center: { opacity: 1, x: 0 },
                  exit: (d: number) => ({ opacity: 0, x: -d * 50 }),
                }}
                initial="enter" animate="center" exit="exit"
                transition={{ type: "spring" as const, stiffness: 340, damping: 34 }}
                className="bg-white rounded-[28px] shadow-lg border border-white/80 flex flex-col overflow-hidden mx-auto"
                style={{ height: "calc(100svh - 200px)", maxWidth: "680px" }}
              >
                {/* Card header — touch target for swipe */}
                <div
                  className="px-6 py-4 flex items-center justify-between border-b border-[var(--color-border)]/30 flex-shrink-0 cursor-grab active:cursor-grabbing"
                  style={{ background: `linear-gradient(135deg, ${color}15 0%, transparent 100%)`, touchAction: "none" }}
                  {...touchSwipe}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl select-none">{LANG_FLAGS[translation.langCode] ?? "🌐"}</span>
                    <span className="font-[family:var(--font-heading)] font-semibold text-base text-[var(--color-text-primary)] tracking-wide select-none">{translation.langName}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {/* Progress dots */}
                    <div className="flex gap-1 mr-1">
                      {translations.map((_, di) => (
                        <div key={di} className="rounded-full transition-all"
                          style={{ width: di === activeCard ? 14 : 5, height: 5, backgroundColor: di === activeCard ? color : `${color}40` }} />
                      ))}
                    </div>
                    <motion.button whileTap={{ scale: 0.88 }}
                      onClick={() => handleSpeak(translation.translatedText, translation.langCode, i)}
                      className="w-10 h-10 rounded-full flex items-center justify-center shadow-sm transition-all"
                      style={{ backgroundColor: ttsPlaying === i ? color : `${color}20`, color: ttsPlaying === i ? "white" : color }}>
                      <Volume2 className="w-4 h-4" />
                    </motion.button>
                  </div>
                </div>

                {/* Scrollable body */}
                <div className="flex-1 overflow-y-auto hide-scrollbar overscroll-contain">
                  <div className="px-6 pt-6 pb-4">
                    <ClickableText text={translation.translatedText} langCode={translation.langCode}
                      langName={translation.langName} onWordClick={handleWordClick} />
                  </div>

                  <div className="mx-6 h-px mb-4 opacity-25"
                    style={{ backgroundImage: "repeating-linear-gradient(90deg,var(--color-text-muted) 0,var(--color-text-muted) 4px,transparent 4px,transparent 10px)" }} />

                  {/* Grammar */}
                  <div className="px-6 pb-4">
                    <div className="flex items-center gap-2 mb-3">
                      <button onClick={() => setShowGrammar((p) => ({ ...p, [translation.translationId]: !isGrammarOpen }))}
                        className="flex items-center gap-2 flex-1 text-left">
                        <BookOpen className="w-4 h-4 text-[var(--color-primary)]" />
                        <span className="text-xs font-bold tracking-widest text-[var(--color-text-muted)] uppercase flex-1">语法精讲</span>
                        <motion.div animate={{ rotate: isGrammarOpen ? 90 : 0 }} transition={{ type: "spring" as const, stiffness: 300, damping: 28 }}>
                          <ChevronRight className="w-4 h-4 text-[var(--color-text-muted)]" />
                        </motion.div>
                      </button>
                      {/* Refresh grammar */}
                      <motion.button whileTap={{ scale: 0.85 }}
                        onClick={() => handleRefreshGrammar(translation.translationId)}
                        disabled={isRefreshingGrammar}
                        className="w-7 h-7 flex items-center justify-center rounded-full bg-[var(--color-primary)]/10 text-[var(--color-primary)] disabled:opacity-40"
                        title="刷新语法精讲">
                        <motion.div animate={{ rotate: isRefreshingGrammar ? 360 : 0 }}
                          transition={isRefreshingGrammar ? { duration: 1, repeat: Infinity, ease: "linear" } : {}}>
                          <RefreshCw className="w-3.5 h-3.5" />
                        </motion.div>
                      </motion.button>
                    </div>
                    <AnimatePresence>
                      {isGrammarOpen && (
                        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                          <div className="bg-[var(--color-accent)]/80 rounded-2xl p-4 text-sm text-[var(--color-text-secondary)] leading-relaxed whitespace-pre-wrap border border-[var(--color-border)]/40">
                            {isRefreshingGrammar ? (
                              <div className="flex items-center gap-2 text-[var(--color-text-muted)]">
                                <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }}>
                                  <RefreshCw className="w-4 h-4" />
                                </motion.div>
                                <span>重新生成语法精讲...</span>
                              </div>
                            ) : (
                              grammarNotes || <span className="text-[var(--color-text-muted)]">暂无语法精讲，点刷新生成</span>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* QA */}
                  {translation.translationId > 0 && (
                    <div className="px-6 pb-6">
                      <div className="flex items-center gap-2 mb-3">
                        <button onClick={() => setShowQa((p) => ({ ...p, [translation.translationId]: !isQaOpen }))}
                          className="flex items-center gap-2 flex-1 text-left">
                          <svg className="w-4 h-4 flex-shrink-0" style={{ color }} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                          </svg>
                          <span className="text-xs font-bold tracking-widest text-[var(--color-text-muted)] uppercase flex-1">
                            {pairCount > 0 ? `对话 (${pairCount})` : "有问题？提问"}
                          </span>
                          <motion.div animate={{ rotate: isQaOpen ? 90 : 0 }} transition={{ type: "spring" as const, stiffness: 300, damping: 28 }}>
                            <ChevronRight className="w-4 h-4 text-[var(--color-text-muted)]" />
                          </motion.div>
                        </button>
                        {pairCount > 0 && (
                          <motion.button whileTap={{ scale: 0.85 }} onClick={() => handleClearQa(translation.translationId)}
                            className="w-7 h-7 flex items-center justify-center rounded-full bg-[var(--color-states-error)]/10 text-[var(--color-states-error)]" title="清空全部">
                            <Trash2 className="w-3.5 h-3.5" />
                          </motion.button>
                        )}
                      </div>
                      <AnimatePresence>
                        {isQaOpen && (
                          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                            <div className="rounded-2xl overflow-hidden border border-[var(--color-border)]/40" style={{ backgroundColor: `${color}08` }}>
                              {pairCount > 0 && (
                                <div className="p-3 space-y-4 max-h-80 overflow-y-auto hide-scrollbar">
                                  {Array.from({ length: pairCount }).map((_, pi) => {
                                    const userMsg = msgs[pi * 2];
                                    const assistantMsg = msgs[pi * 2 + 1];
                                    const isEditingThis = editingIdx === pi;
                                    return (
                                      <div key={pi} className="space-y-2">
                                        <div className="flex items-start gap-2">
                                          {isEditingThis ? (
                                            <div className="flex-1 flex gap-2">
                                              <input autoFocus defaultValue={userMsg?.content ?? ""}
                                                onKeyDown={(e) => {
                                                  if (e.key === "Enter" && !e.shiftKey) {
                                                    e.preventDefault();
                                                    const val = (e.target as HTMLInputElement).value.trim();
                                                    if (val) handleAskQuestion(translation.translationId, val, pi);
                                                  }
                                                  if (e.key === "Escape") setEditingPair((p) => ({ ...p, [translation.translationId]: null }));
                                                }}
                                                className="flex-1 bg-white border border-[var(--color-primary)] rounded-full px-3 py-1.5 text-sm focus:outline-none" />
                                              <motion.button whileTap={{ scale: 0.88 }}
                                                onClick={(e) => {
                                                  const inp = e.currentTarget.parentElement?.querySelector("input") as HTMLInputElement;
                                                  const val = inp?.value.trim();
                                                  if (val) handleAskQuestion(translation.translationId, val, pi);
                                                }}
                                                className="w-8 h-8 flex items-center justify-center rounded-full text-white flex-shrink-0" style={{ backgroundColor: color }}>
                                                <Send className="w-3 h-3" />
                                              </motion.button>
                                            </div>
                                          ) : (
                                            <>
                                              <div className="flex-1 flex justify-end">
                                                <div className="max-w-[85%] px-3.5 py-2 rounded-2xl text-sm leading-relaxed text-white" style={{ backgroundColor: color }}>
                                                  {userMsg?.content}
                                                </div>
                                              </div>
                                              <div className="flex flex-col gap-1 flex-shrink-0">
                                                <motion.button whileTap={{ scale: 0.85 }}
                                                  onClick={() => setEditingPair((p) => ({ ...p, [translation.translationId]: pi }))}
                                                  className="w-6 h-6 flex items-center justify-center rounded-full bg-white/80 text-[var(--color-text-muted)] hover:text-[var(--color-primary)]" title="编辑重问">
                                                  <Pencil className="w-3 h-3" />
                                                </motion.button>
                                                <motion.button whileTap={{ scale: 0.85 }}
                                                  onClick={() => handleAskQuestion(translation.translationId, userMsg?.content, pi)}
                                                  className="w-6 h-6 flex items-center justify-center rounded-full bg-white/80 text-[var(--color-text-muted)] hover:text-[var(--color-primary)]" title="重新回答">
                                                  <RotateCcw className="w-3 h-3" />
                                                </motion.button>
                                                <motion.button whileTap={{ scale: 0.85 }}
                                                  onClick={() => handleDeletePair(translation.translationId, pi)}
                                                  className="w-6 h-6 flex items-center justify-center rounded-full bg-white/80 text-[var(--color-states-error)]" title="删除">
                                                  <Trash2 className="w-3 h-3" />
                                                </motion.button>
                                              </div>
                                            </>
                                          )}
                                        </div>
                                        {assistantMsg && !isEditingThis && (
                                          <div className="flex justify-start">
                                            <div className="max-w-[88%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed bg-white/90 text-[var(--color-text-primary)] shadow-sm">
                                              {assistantMsg.content || (
                                                <span className="flex gap-1 items-center">
                                                  {[0,1,2].map((k) => (
                                                    <motion.span key={k} className="w-1.5 h-1.5 rounded-full bg-current inline-block"
                                                      animate={{ opacity: [0.3,1,0.3] }} transition={{ duration: 0.8, delay: k*0.2, repeat: Infinity }} />
                                                  ))}
                                                </span>
                                              )}
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                              <div className="flex gap-2 p-3 border-t border-[var(--color-border)]/20 bg-white/40">
                                <input value={qaInput[translation.translationId] ?? ""}
                                  onChange={(e) => setQaInput((p) => ({ ...p, [translation.translationId]: e.target.value }))}
                                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleAskQuestion(translation.translationId); } }}
                                  placeholder={`就这段${translation.langName}内容提问...`}
                                  className="flex-1 bg-white border border-[var(--color-border)] rounded-full px-4 py-2 text-sm text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-primary)] transition-colors"
                                  disabled={isStreaming} />
                                <motion.button whileTap={{ scale: 0.88 }}
                                  onClick={() => handleAskQuestion(translation.translationId)}
                                  disabled={isStreaming || !(qaInput[translation.translationId]?.trim())}
                                  className="w-9 h-9 flex items-center justify-center rounded-full text-white shadow-sm disabled:opacity-40 flex-shrink-0"
                                  style={{ backgroundColor: color }}>
                                  <Send className="w-3.5 h-3.5" />
                                </motion.button>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Word popup */}
      <AnimatePresence>
        {showWordPopup && (
          <WordPopup word={wordInfo?.word ?? ""} langCode={wordLangCode} langName={wordLangName}
            sourceText={wordSourceText} info={wordInfo}
            loading={wordLoading} onClose={() => setShowWordPopup(false)} />
        )}
      </AnimatePresence>

      {/* Source text full popup */}
      <AnimatePresence>
        {showSourcePopup && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50" onClick={() => setShowSourcePopup(false)} />
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.97 }}
              transition={{ type: "spring" as const, stiffness: 380, damping: 36 }}
              className="fixed inset-x-5 top-1/2 -translate-y-1/2 bg-white rounded-3xl p-6 z-50 shadow-2xl max-w-lg mx-auto"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-[family:var(--font-heading)] font-semibold text-base text-[var(--color-text-primary)]">原文</h3>
                <motion.button whileTap={{ scale: 0.88 }} onClick={() => setShowSourcePopup(false)}
                  className="w-8 h-8 flex items-center justify-center rounded-full bg-[var(--color-accent)] text-[var(--color-text-muted)]">
                  <X className="w-4 h-4" />
                </motion.button>
              </div>
              <div className="max-h-[50svh] overflow-y-auto hide-scrollbar">
                <p className="text-base leading-relaxed text-[var(--color-text-primary)] whitespace-pre-wrap"
                  style={{ fontFamily: "var(--font-heading), serif" }}>
                  {diaryContent}
                </p>
                {grammarCorrection && (
                  <div className="mt-4 pt-4 border-t border-[var(--color-border)]">
                    <p className="text-xs font-bold text-[var(--color-primary)] mb-2 tracking-wide uppercase">语法纠错版</p>
                    <p className="text-sm leading-relaxed text-[var(--color-text-secondary)] whitespace-pre-wrap">{grammarCorrection}</p>
                    {diaryGrammarNotes && (
                      <p className="text-xs text-[var(--color-text-muted)] mt-2 leading-relaxed">{diaryGrammarNotes}</p>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
      </AnimatePresence>
    </div>
  );
}
