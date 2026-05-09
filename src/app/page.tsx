"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useUser, SignInButton } from "@clerk/nextjs";
import { getLanguages, translateDiary, type UserLanguage } from "@/lib/api";
import { setPendingResult } from "@/lib/deck-store";
import { LanguageChip } from "@/components/diary/language-chip";
import { Globe, Clock, Languages, Radio, Library, X, Settings } from "lucide-react";
import { toast } from "sonner";
import { HomePodcastPicker } from "@/components/diary/home-podcast-picker";
import { usePodcast } from "@/lib/context/podcast-context";
import Link from "next/link";

const MAX_CHARS = 500;

const LANG_COLORS: Record<string, string> = {
  en: "#4F9CF9", ja: "#FF6B6B", ko: "#5ECBAA", es: "#FFB347",
  fr: "#A78BFA", de: "#F87171", it: "#34D399", pt: "#60A5FA",
  ru: "#FBBF24", ar: "#F472B6", th: "#818CF8",
};

function getDateLabel(isoOrEmpty: string) {
  const now = isoOrEmpty ? new Date(isoOrEmpty) : new Date();
  const weekdays = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];
  const month = now.getMonth() + 1;
  const day = now.getDate();
  return {
    day: `${month}月${day}日`,
    weekday: weekdays[now.getDay()],
  };
}

export default function HomePage() {
  const { user, isLoaded } = useUser();
  const loading = !isLoaded;
  const router = useRouter();

  const [content, setContent] = useState("");
  const [languages, setLanguages] = useState<UserLanguage[]>([]);
  const [isTranslating, setIsTranslating] = useState(false);
  const { isOpen: showPodcast, openPodcast, closePodcast } = usePodcast();
  const [showPodcastPicker, setShowPodcastPicker] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [pickedDate, setPickedDate] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { day, weekday } = getDateLabel(pickedDate);

  useEffect(() => {
    if (user) {
      getLanguages().then(setLanguages).catch(() => {});
    }
  }, [user]);

  const handleTranslate = async () => {
    if (!user) { return; }
    if (!content.trim()) { toast.error("请先写点什么再翻译"); return; }
    if (languages.length === 0) { toast.error("请先在语种设置中添加目标语言"); return; }

    setIsTranslating(true);
    try {
      const result = await translateDiary(
        content,
        languages.map((l) => ({ langCode: l.langCode, langName: l.langName })),
        pickedDate || undefined,
      );
      setPendingResult(result);
      router.push(`/deck/${result.diary.id}`);
    } catch {
      toast.error("翻译失败，请稍后重试");
    } finally {
      setIsTranslating(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-svh flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 animate-pulse bg-[var(--color-secondary)] rounded-full" />
          <div className="h-3 w-24 animate-pulse bg-[var(--color-border)] rounded-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="h-svh flex flex-col bg-[var(--color-accent)] relative overflow-hidden">
      {/* Safe-area top spacer — prevents content from going under the status bar */}
      <div className="flex-shrink-0" style={{ height: "env(safe-area-inset-top)" }} />
      {/* Decorative blobs */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-[var(--color-secondary)]/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-40 left-0 w-48 h-48 bg-[var(--color-primary)]/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header: button row first, date below */}
      <div className="relative z-10 px-5 pt-12 pb-2 flex-shrink-0">
        {/* Button row */}
        <div className="flex items-center justify-between mb-3">
          {/* Left: History + Vocabulary */}
          <div className="flex items-center gap-2">
            <Link href="/history">
              <motion.div whileTap={{ scale: 0.9 }}
                className="w-11 h-11 flex items-center justify-center rounded-2xl bg-white/70 backdrop-blur border border-[var(--color-border)] text-[var(--color-text-secondary)] shadow-sm"
                aria-label="历史记录">
                <Clock className="w-5 h-5" />
              </motion.div>
            </Link>
            <Link href="/vocabulary">
              <motion.div whileTap={{ scale: 0.9 }}
                className="w-11 h-11 flex items-center justify-center rounded-2xl bg-white/70 backdrop-blur border border-[var(--color-border)] text-[var(--color-text-secondary)] shadow-sm"
                aria-label="生词本">
                <Library className="w-5 h-5" />
              </motion.div>
            </Link>
          </div>

          {/* Right: Podcast + Settings */}
          <div className="flex items-center gap-2">
            <motion.button whileTap={{ scale: 0.9 }}
              onClick={() => { if (!user) { return; } setShowPodcastPicker(true); }}
              className={`w-11 h-11 flex items-center justify-center rounded-2xl border shadow-sm transition-colors ${
                showPodcast
                  ? "bg-[var(--color-primary)] border-[var(--color-primary)] text-white"
                  : "bg-white/70 backdrop-blur border-[var(--color-border)] text-[var(--color-text-secondary)]"
              }`}
              aria-label="历史播客">
              <Radio className="w-5 h-5" />
            </motion.button>
            <Link href="/settings">
              <motion.div whileTap={{ scale: 0.9 }}
                className="w-11 h-11 flex items-center justify-center rounded-2xl bg-white/70 backdrop-blur border border-[var(--color-border)] text-[var(--color-text-secondary)] shadow-sm"
                aria-label="设置">
                <Settings className="w-5 h-5" />
              </motion.div>
            </Link>
          </div>
        </div>

        {/* Date — below buttons, centred, tappable for date picker */}
        <div className="flex flex-col items-center py-2">
          <span className="text-[9px] font-bold tracking-[0.2em] text-[var(--color-primary)] uppercase mb-1">
            Journal of the Day
          </span>
          <button
            onClick={() => setShowDatePicker(true)}
            className="font-[family:var(--font-heading)] font-semibold tracking-widest text-[var(--color-text-primary)] text-base relative pb-1 active:opacity-70 transition-opacity"
          >
            {day} · {weekday}
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-4 h-0.5 bg-[var(--color-primary)] rounded-full" />
          </button>
        </div>
      </div>

      {/* Writing area */}
      <div className="relative z-10 flex-1 flex flex-col px-5 pt-2">
        {!user ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-5 py-16">
            <div className="w-16 h-16 rounded-3xl bg-[var(--color-primary)]/10 flex items-center justify-center">
              <Globe className="w-8 h-8 text-[var(--color-primary)]" />
            </div>
            <div className="text-center">
              <div className="font-[family:var(--font-heading)] text-xl font-semibold text-[var(--color-text-primary)] mb-2">
                开始你的多语言日记
              </div>
              <div className="text-sm text-[var(--color-text-muted)] leading-relaxed max-w-[280px]">
                每一篇日记，都是一次外语学习的机会
              </div>
            </div>
            <SignInButton mode="modal">
              <motion.button whileTap={{ scale: 0.96 }}
                className="px-8 py-3 bg-[var(--color-primary)] text-white rounded-2xl font-semibold text-sm tracking-wide shadow-lg">
                登录开始
              </motion.button>
            </SignInButton>
          </div>
        ) : (
          <>
            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => { if (e.target.value.length <= MAX_CHARS) setContent(e.target.value); }}
              placeholder="记录今天发生的事，或当下的情绪。AI 会把它翻译成多种语言，帮你在日常记录中学外语…"
              className="flex-1 w-full bg-transparent border-none resize-none focus:outline-none focus:ring-0 text-[18px] leading-[1.9] tracking-wide font-[family:var(--font-heading)] text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] min-h-[120px] overflow-y-auto"
              style={{ fontFamily: "var(--font-heading), serif" }}
            />

            {/* Bottom row */}
            <div className="mt-3 flex items-center justify-between pb-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                {languages.length === 0 ? (
                  <span className="text-xs text-[var(--color-text-muted)]">暂无目标语言</span>
                ) : (
                  languages.slice(0, 5).map((lang) => (
                    <LanguageChip key={lang.langCode} langCode={lang.langCode} langName={lang.langName} />
                  ))
                )}
                {languages.length > 5 && (
                  <span className="text-xs text-[var(--color-text-muted)]">+{languages.length - 5}</span>
                )}
              </div>
              <span className={`text-xs tabular-nums ${content.length > MAX_CHARS * 0.9 ? "text-amber-500" : "text-[var(--color-text-muted)]"}`}>
                {content.length}/{MAX_CHARS}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Translate button */}
      {user && (
        <div className="relative z-10 px-5 flex-shrink-0"
          style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 12px)", paddingTop: "4px" }}>
          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={handleTranslate}
            disabled={isTranslating || !content.trim()}
            className="w-full h-14 rounded-3xl font-semibold text-white shadow-lg disabled:opacity-40 overflow-hidden relative"
            style={{ background: "linear-gradient(135deg, var(--color-primary) 0%, #2d7a5e 100%)" }}
          >
            <AnimatePresence mode="wait">
              {isTranslating ? (
                <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="flex items-center justify-center gap-3">
                  {[0, 1, 2].map((i) => (
                    <motion.div key={i} className="w-1.5 h-1.5 bg-white/80 rounded-full"
                      animate={{ y: [0, -6, 0] }}
                      transition={{ duration: 0.5, delay: i * 0.1, repeat: Infinity }} />
                  ))}
                  <span className="font-semibold tracking-widest text-sm uppercase">翻译中...</span>
                </motion.div>
              ) : (
                <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="flex items-center justify-center gap-3">
                  <svg className="text-[var(--color-secondary)]" fill="none" height="18" stroke="currentColor"
                    strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" viewBox="0 0 24 24" width="18">
                    <path d="m5 8 6 6" /><path d="m4 14 6-6 2-3" /><path d="M2 5h12" />
                    <path d="M7 2h1" /><path d="m22 22-5-10-5 10" /><path d="M14 18h6" />
                  </svg>
                  <span className="font-semibold tracking-widest text-sm uppercase">Translate &amp; Learn</span>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.button>
        </div>
      )}

      {/* Podcast picker */}
      <AnimatePresence>
        {showPodcastPicker && <HomePodcastPicker
          onClose={() => setShowPodcastPicker(false)}
          onLaunch={(translations) => { openPodcast(translations); setShowPodcastPicker(false); }}
        />}
      </AnimatePresence>

      {/* Date picker — text input style, compact */}
      <AnimatePresence>
        {showDatePicker && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center"
            onClick={(e) => { if (e.target === e.currentTarget) setShowDatePicker(false); }}>
            <motion.div
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 320 }}
              className="w-full max-w-lg bg-white rounded-t-2xl px-5 pt-4"
              style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 16px)" }}
              onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-3">
                <span className="font-semibold text-[var(--color-text-primary)] text-sm">设置记录时间</span>
                <button onClick={() => setShowDatePicker(false)}>
                  <X className="w-4 h-4 text-[var(--color-text-muted)]" />
                </button>
              </div>
              {/* Two text inputs side by side: date + time */}
              <div className="flex gap-2">
                <div className="flex-1">
                  <p className="text-[10px] text-[var(--color-text-muted)] mb-1 uppercase tracking-wide">日期</p>
                  <input
                    type="date"
                    value={pickedDate ? pickedDate.split("T")[0] : new Date().toISOString().split("T")[0]}
                    onChange={(e) => {
                      const timePart = pickedDate?.split("T")[1] ?? `${new Date().getHours().toString().padStart(2,"0")}:${new Date().getMinutes().toString().padStart(2,"0")}`;
                      setPickedDate(`${e.target.value}T${timePart}`);
                    }}
                    className="w-full border border-[var(--color-border)] rounded-xl px-3 py-2.5 text-sm text-[var(--color-text-primary)] outline-none focus:border-[var(--color-primary)] bg-[var(--color-accent)]/50"
                  />
                </div>
                <div className="w-28">
                  <p className="text-[10px] text-[var(--color-text-muted)] mb-1 uppercase tracking-wide">时间</p>
                  <input
                    type="time"
                    value={pickedDate ? pickedDate.split("T")[1]?.slice(0,5) ?? "00:00" : `${new Date().getHours().toString().padStart(2,"0")}:${new Date().getMinutes().toString().padStart(2,"0")}`}
                    onChange={(e) => {
                      const datePart = pickedDate?.split("T")[0] ?? new Date().toISOString().split("T")[0];
                      setPickedDate(`${datePart}T${e.target.value}`);
                    }}
                    className="w-full border border-[var(--color-border)] rounded-xl px-3 py-2.5 text-sm text-[var(--color-text-primary)] outline-none focus:border-[var(--color-primary)] bg-[var(--color-accent)]/50"
                  />
                </div>
              </div>
              <div className="flex gap-2.5 mt-3">
                <motion.button whileTap={{ scale: 0.95 }}
                  onClick={() => { setPickedDate(""); setShowDatePicker(false); }}
                  className="flex-1 py-2.5 rounded-xl border border-[var(--color-border)] text-[var(--color-text-secondary)] text-sm">
                  恢复今天
                </motion.button>
                <motion.button whileTap={{ scale: 0.95 }}
                  onClick={() => setShowDatePicker(false)}
                  className="flex-1 py-2.5 rounded-xl bg-[var(--color-primary)] text-white text-sm font-semibold">
                  确认
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
