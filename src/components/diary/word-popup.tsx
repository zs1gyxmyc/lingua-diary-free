"use client";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { X, Volume2, Bookmark, BookmarkCheck } from "lucide-react";
import { speakText } from "@/lib/tts";
import { saveWord, deleteWord } from "@/lib/api";
import { toast } from "sonner";

interface WordInfo {
  pronunciation: string;
  meaning: string;
  partOfSpeech: string;
  baseForm?: string | null;
  inflectionNote?: string | null;
  examples: Array<{ original: string; translation: string }>;
}

interface Props {
  word: string;
  langCode: string;
  langName: string;
  sourceText?: string;
  info: WordInfo | null;
  loading: boolean;
  onClose: () => void;
  onPremiumRequired?: () => void;
}

const SPRING = { type: "spring" as const, stiffness: 360, damping: 36 };

export function WordPopup({ word, langCode, langName, sourceText, info, loading, onClose, onPremiumRequired }: Props) {
  const [savedId, setSavedId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const rate = typeof window !== "undefined"
    ? parseFloat(localStorage.getItem("lingua_default_tts_rate") ?? "1") || 1
    : 1;

  const handleSpeak = () => {
    if (word) speakText(word, langCode, rate);
  };

  useEffect(() => {
    if (!loading && info && word) {
      const t = setTimeout(() => speakText(word, langCode, rate), 300);
      return () => clearTimeout(t);
    }
  }, [loading, info]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSave = async () => {
    if (!info) return;
    setSaving(true);
    try {
      if (savedId !== null) {
        await deleteWord(savedId);
        setSavedId(null);
        toast.success("已从生词本移除");
      } else {
        const ex = info.examples?.[0];
        const result = await saveWord({
          word, langCode, langName,
          pronunciation: info.pronunciation,
          meaning: info.meaning,
          partOfSpeech: info.partOfSpeech,
          exampleOriginal: ex?.original,
          exampleTranslation: ex?.translation,
          sourceText,
        });
        if ("error" in result) {
          toast.error("操作失败，请重试");
          return;
        }
        if ((result as { saved: boolean; id: number }).saved) {
          setSavedId((result as { saved: boolean; id: number }).id);
          toast.success("已加入生词本");
        } else {
          setSavedId((result as { saved: boolean; id: number }).id);
          toast("已在生词本中");
        }
      }
    } catch {
      toast.error("操作失败，请重试");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {/* Overlay */}
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
        onClick={onClose}
      />

      {/* Bottom sheet */}
      <motion.div
        initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
        transition={SPRING}
        drag="y" dragConstraints={{ top: 0 }} dragElastic={0.18}
        onDragEnd={(_, i) => { if (i.offset.y > 80 || i.velocity.y > 600) onClose(); }}
        className="fixed left-0 right-0 bg-[var(--color-text-primary)] text-white z-50 rounded-t-3xl shadow-2xl flex flex-col"
        style={{ bottom: 0, maxHeight: "72svh", paddingBottom: "calc(env(safe-area-inset-bottom) + 60px)", touchAction: "pan-x" }}
      >
        {/* Handle */}
        <div className="flex justify-center pt-3 pb-1 flex-shrink-0">
          <div className="w-10 h-1 rounded-full bg-white/20" />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between px-6 pt-2 pb-4 flex-shrink-0 border-b border-white/10">
          <div className="flex-1 min-w-0 mr-3">
            {loading ? (
              <>
                <div className="h-7 w-28 bg-white/20 rounded-lg animate-pulse" />
                <div className="h-4 w-20 bg-white/15 rounded animate-pulse mt-2" />
              </>
            ) : (
              <>
                <h3 className="text-2xl font-semibold break-all leading-tight"
                  style={{ fontFamily: "var(--font-heading), serif" }}>
                  {word}
                </h3>
                {info?.pronunciation && (
                  <p className="text-sm text-[var(--color-secondary)] mt-1.5 leading-snug break-all">
                    {info.pronunciation}
                  </p>
                )}
              </>
            )}
          </div>
          <div className="flex items-center gap-2 flex-shrink-0 pt-0.5">
            {/* TTS */}
            <motion.button whileTap={{ scale: 0.88 }} onClick={handleSpeak}
              className="w-9 h-9 flex items-center justify-center rounded-full bg-[var(--color-primary)]/50 text-[var(--color-secondary)]"
              aria-label="发音">
              <Volume2 className="w-4 h-4" />
            </motion.button>
            {/* Bookmark */}
            {!loading && info && (
              <motion.button whileTap={{ scale: 0.88 }} onClick={handleSave} disabled={saving}
                className={`w-9 h-9 flex items-center justify-center rounded-full transition-colors ${
                  savedId !== null
                    ? "bg-yellow-400/30 text-yellow-300"
                    : "bg-white/10 text-white/60 hover:text-yellow-300"
                }`}
                aria-label={savedId !== null ? "已收藏" : "收藏"}>
                {savedId !== null
                  ? <BookmarkCheck className="w-4 h-4" />
                  : <Bookmark className="w-4 h-4" />}
              </motion.button>
            )}
            {/* Close */}
            <motion.button whileTap={{ scale: 0.88 }} onClick={onClose}
              className="w-9 h-9 flex items-center justify-center rounded-full bg-white/10 text-white/60">
              <X className="w-4 h-4" />
            </motion.button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto hide-scrollbar overscroll-contain px-6 py-5 space-y-5"
          onPointerDown={(e) => e.stopPropagation()}>
          {loading ? (
            <div className="space-y-4">
              <div className="h-4 w-16 bg-white/15 rounded animate-pulse" />
              <div className="h-5 w-full bg-white/10 rounded animate-pulse" />
              <div className="h-5 w-4/5 bg-white/10 rounded animate-pulse" />
              <div className="h-px bg-white/10 my-4" />
              <div className="h-4 w-12 bg-white/15 rounded animate-pulse" />
              <div className="h-4 w-full bg-white/10 rounded animate-pulse" />
              <div className="h-4 w-3/4 bg-white/10 rounded animate-pulse" />
            </div>
          ) : info ? (
            <>
              {info.partOfSpeech && (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/10 text-xs text-white/60 tracking-wide">
                    {info.partOfSpeech}
                  </div>
                  {info.inflectionNote && (
                    <div className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[var(--color-primary)]/40 text-xs text-[var(--color-secondary)] tracking-wide">
                      {info.inflectionNote}
                    </div>
                  )}
                </div>
              )}
              {info.baseForm && (
                <div className="flex items-center gap-2 bg-white/8 rounded-2xl px-4 py-3">
                  <span className="text-[10px] font-bold tracking-widest text-white/40 uppercase flex-shrink-0">原形</span>
                  <span className="text-base font-semibold text-[var(--color-secondary)] ml-1"
                    style={{ fontFamily: "var(--font-heading), serif" }}>
                    {info.baseForm}
                  </span>
                </div>
              )}
              <div className="bg-white/8 rounded-2xl p-4">
                <div className="text-[10px] font-bold tracking-widest text-white/40 uppercase mb-2">释义</div>
                <p className="text-base text-white/90 leading-relaxed">{info.meaning}</p>
              </div>
              {info.examples?.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold tracking-widest text-white/40 uppercase mb-3">例句</div>
                  <div className="space-y-3">
                    {info.examples.map((ex, i) => (
                      <div key={i} className="bg-white/8 rounded-2xl p-4 space-y-1.5">
                        <p className="text-base leading-relaxed" style={{ color: "var(--color-secondary)" }}>{ex.original}</p>
                        <p className="text-sm text-white/55 leading-relaxed">{ex.translation}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="text-white/50 text-sm text-center py-8">查词失败，请重试</div>
          )}
        </div>
      </motion.div>
    </>
  );
}
