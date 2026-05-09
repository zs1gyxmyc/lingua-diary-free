"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuthStore } from "@/stores/useAuthStore";
import { getVocabulary, deleteWord, type VocabWord } from "@/lib/api";
import { Trash2, Volume2, BookOpen, ChevronLeft } from "lucide-react";
import Link from "next/link";
import { speakText } from "@/lib/tts";
import { toast } from "sonner";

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

function formatDate(iso: string) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export default function VocabularyPage() {
  const { user, isLoaded } = useAuthStore();
  const router = useRouter();
  const loading = !isLoaded;
  const [words, setWords] = useState<VocabWord[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [selectedLang, setSelectedLang] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<number | null>(null);

  useEffect(() => {
    if (user) {
      getVocabulary()
        .then(setWords)
        .catch(() => toast.error("加载失败"))
        .finally(() => setDataLoading(false));
    } else if (!loading) {
      setDataLoading(false);
    }
  }, [user, loading]);

  const handleDelete = async (id: number) => {
    try {
      await deleteWord(id);
      setWords((prev) => prev.filter((w) => w.id !== id));
      toast.success("已移除");
    } catch {
      toast.error("移除失败");
    }
  };

  // Get unique languages from saved words
  const langs = Array.from(new Map(words.map((w) => [w.langCode, w.langName])).entries());

  const filtered = selectedLang === "all"
    ? words
    : words.filter((w) => w.langCode === selectedLang);

  if (loading || dataLoading) {
    return (
      <div className="min-h-svh bg-[var(--color-accent)] px-5 pt-4">
        <div className="h-7 w-36 bg-white/60 rounded-xl animate-pulse mb-6" />
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <div key={i} className="h-20 bg-white/60 rounded-2xl animate-pulse" />)}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-svh bg-[var(--color-accent)] flex flex-col items-center justify-center gap-5 px-5">
        <div className="text-5xl">📚</div>
        <div className="text-center">
          <div className="font-[family:var(--font-heading)] text-xl font-semibold text-[var(--color-text-primary)] mb-2">生词本</div>
          <p className="text-sm text-[var(--color-text-muted)]">登录后收藏你遇到的生词</p>
        </div>
        <motion.button whileTap={{ scale: 0.96 }}
            onClick={() => router.push("/login")}
            className="px-8 py-3 bg-[var(--color-primary)] text-white rounded-2xl font-semibold text-sm shadow-lg">
            登录
          </motion.button>
      </div>
    );
  }

  return (
    <div className="min-h-svh bg-[var(--color-accent)] flex flex-col">
      <div className="flex-shrink-0" style={{ height: "env(safe-area-inset-top)" }} />
      {/* Header */}
      <div className="px-5 pt-12 pb-4 border-b border-[var(--color-border)]/30">
        <div className="flex items-center gap-2">
          <Link href="/" className="md:hidden flex-shrink-0">
            <motion.div whileTap={{ scale: 0.9 }}
              className="flex items-center gap-0.5 text-[var(--color-primary)] font-semibold text-sm h-9 pr-2">
              <ChevronLeft className="w-5 h-5" />
              <span className="text-xs">返回</span>
            </motion.div>
          </Link>
          <h1 className="font-[family:var(--font-heading)] font-semibold text-xl text-[var(--color-text-primary)] flex-1">
            生词本
          </h1>
          <span className="text-xs text-[var(--color-text-muted)] bg-white/60 px-2.5 py-1 rounded-full flex-shrink-0">
            {filtered.length} 词
          </span>
        </div>

        {/* Language filter tabs */}
        {langs.length > 0 && (
          <div className="flex gap-2 mt-3 overflow-x-auto hide-scrollbar pb-0.5">
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => setSelectedLang("all")}
              className="flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition-all"
              style={{
                backgroundColor: selectedLang === "all" ? "var(--color-primary)" : "white",
                color: selectedLang === "all" ? "white" : "var(--color-text-secondary)",
                border: `1px solid ${selectedLang === "all" ? "var(--color-primary)" : "var(--color-border)"}`,
              }}>
              全部
            </motion.button>
            {langs.map(([code, name]) => {
              const active = selectedLang === code;
              const color = LANG_COLORS[code] ?? "#94A3B8";
              return (
                <motion.button key={code} whileTap={{ scale: 0.95 }}
                  onClick={() => setSelectedLang(code)}
                  className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all"
                  style={{
                    backgroundColor: active ? `${color}20` : "white",
                    borderColor: active ? color : "var(--color-border)",
                    color: active ? color : "var(--color-text-secondary)",
                  }}>
                  <span>{LANG_FLAGS[code] ?? "🌐"}</span>
                  <span>{name}</span>
                </motion.button>
              );
            })}
          </div>
        )}
      </div>

      {/* Word list */}
      <div className="flex-1 px-5 py-4 space-y-3 overflow-y-auto hide-scrollbar pb-8">
        {filtered.length === 0 ? (
          <div className="text-center py-20 flex flex-col items-center gap-3">
            <div className="text-5xl">📖</div>
            <p className="text-[var(--color-text-secondary)] font-[family:var(--font-heading)] text-base">
              {words.length === 0 ? "还没有收藏的生词" : "该语种暂无生词"}
            </p>
            <p className="text-sm text-[var(--color-text-muted)]">
              在翻译卡片中选中单词，点击书签图标即可收藏
            </p>
          </div>
        ) : (
          <AnimatePresence>
            {filtered.map((w) => {
              const color = LANG_COLORS[w.langCode] ?? "#94A3B8";
              const expanded = expandedId === w.id;
              return (
                <motion.div
                  key={w.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -40 }}
                  className="bg-white rounded-2xl border border-[var(--color-border)]/50 overflow-hidden shadow-sm"
                >
                  {/* Word row */}
                  <button
                    onClick={() => setExpandedId(expanded ? null : w.id)}
                    className="w-full flex items-center gap-3 px-4 py-3.5 text-left"
                  >
                    {/* Lang indicator */}
                    <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm flex-shrink-0"
                      style={{ backgroundColor: `${color}20` }}>
                      {LANG_FLAGS[w.langCode] ?? "🌐"}
                    </div>
                    {/* Word + meaning */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline gap-2">
                        <span className="font-[family:var(--font-heading)] font-semibold text-[var(--color-text-primary)] text-base truncate">
                          {w.word}
                        </span>
                        {w.partOfSpeech && (
                          <span className="text-[10px] text-[var(--color-text-muted)] flex-shrink-0">{w.partOfSpeech}</span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--color-text-muted)] truncate mt-0.5">{w.meaning}</p>
                    </div>
                    {/* Date + actions */}
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="text-[10px] text-[var(--color-text-muted)]">{formatDate(w.createdAt as unknown as string)}</span>
                      <motion.button
                        whileTap={{ scale: 0.85 }}
                        onClick={(e) => { e.stopPropagation(); speakText(w.word, w.langCode, 1); }}
                        className="w-7 h-7 flex items-center justify-center rounded-full bg-[var(--color-accent)] text-[var(--color-primary)]"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </motion.button>
                      <motion.button
                        whileTap={{ scale: 0.85 }}
                        onClick={(e) => { e.stopPropagation(); handleDelete(w.id); }}
                        className="w-7 h-7 flex items-center justify-center rounded-full bg-[var(--color-states-error)]/10 text-[var(--color-states-error)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </motion.button>
                    </div>
                  </button>

                  {/* Expanded detail */}
                  <AnimatePresence>
                    {expanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden border-t border-[var(--color-border)]/30"
                      >
                        <div className="px-4 py-3 space-y-2.5 bg-[var(--color-accent)]/40">
                          {w.pronunciation && (
                            <p className="text-xs text-[var(--color-text-muted)]">
                              <span className="font-semibold text-[var(--color-text-secondary)]">发音 </span>
                              {w.pronunciation}
                            </p>
                          )}
                          <p className="text-sm text-[var(--color-text-primary)] leading-relaxed">
                            <span className="text-xs font-semibold text-[var(--color-text-muted)] mr-1">释义</span>
                            {w.meaning}
                          </p>
                          {w.exampleOriginal && (
                            <div className="bg-white rounded-xl px-3 py-2.5 space-y-1 border border-[var(--color-border)]/40">
                              <p className="text-sm leading-relaxed" style={{ color }}>{w.exampleOriginal}</p>
                              {w.exampleTranslation && (
                                <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">{w.exampleTranslation}</p>
                              )}
                            </div>
                          )}
                          {w.sourceText && (
                            <p className="text-xs text-[var(--color-text-muted)] italic leading-relaxed">
                              来源：{w.sourceText.slice(0, 80)}{w.sourceText.length > 80 ? "…" : ""}
                            </p>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
