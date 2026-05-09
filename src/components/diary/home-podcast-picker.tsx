"use client";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Radio, Check, Lock, Eye, EyeOff } from "lucide-react";
import { getDiaries, type Diary } from "@/lib/api";
import { PodcastPlayer, type PodcastTranslation } from "./podcast-player";
import { getDiary } from "@/lib/api";
import { toast } from "sonner";
import { getLockPassword } from "@/components/diary/diary-lock-screen";

const SPRING = { type: "spring" as const, stiffness: 360, damping: 38 };

function formatDate(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const isToday = d.toDateString() === today.toDateString();
  const weekdays = ["周日","周一","周二","周三","周四","周五","周六"];
  if (isToday) return "今天";
  return `${d.getMonth()+1}月${d.getDate()}日 · ${weekdays[d.getDay()]}`;
}

interface Props {
  onClose: () => void;
  onLaunch?: (translations: PodcastTranslation[]) => void;
}

export function HomePodcastPicker({ onClose, onLaunch }: Props) {
  const [diaries, setDiaries] = useState<Diary[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [unlockedIds, setUnlockedIds] = useState<Set<number>>(new Set()); // locally unlocked
  const [launching, setLaunching] = useState(false);
  const [podcastTranslations, setPodcastTranslations] = useState<PodcastTranslation[] | null>(null);

  // Unlock modal for a single locked diary
  const [unlockTarget, setUnlockTarget] = useState<number | null>(null);
  const [unlockPin, setUnlockPin] = useState("");
  const [unlockError, setUnlockError] = useState(false);
  const [showPin, setShowPin] = useState(false);

  useEffect(() => {
    getDiaries()
      .then((list) => {
        setDiaries(list);
        // Default select: first 3 non-locked diaries
        const unlocked = list.filter((d) => !d.isLocked);
        setSelectedIds(new Set(unlocked.slice(0, 3).map((d) => d.id)));
      })
      .catch(() => toast.error("加载历史失败"))
      .finally(() => setLoading(false));
  }, []);

  // Show premium gate if not premium (once loading is done)
  const showGate = false; // All features are free in the self-hosted version

  const handleToggle = (diary: Diary) => {
    if (diary.isLocked && !unlockedIds.has(diary.id)) {
      // Need to unlock first
      setUnlockPin(""); setUnlockError(false); setUnlockTarget(diary.id);
      return;
    }
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(diary.id)) next.delete(diary.id);
      else next.add(diary.id);
      return next;
    });
  };

  const handleUnlock = () => {
    const savedPw = getLockPassword();
    if (savedPw && unlockPin !== savedPw) {
      setUnlockError(true); setUnlockPin(""); return;
    }
    if (unlockTarget !== null) {
      setUnlockedIds((prev) => new Set([...prev, unlockTarget]));
      setSelectedIds((prev) => new Set([...prev, unlockTarget]));
      setUnlockTarget(null);
    }
  };

  const selectAll = () => {
    // Only select non-locked or locally unlocked
    const selectable = diaries.filter((d) => !d.isLocked || unlockedIds.has(d.id));
    setSelectedIds(new Set(selectable.map((d) => d.id)));
  };
  const clearAll = () => setSelectedIds(new Set());

  const handleLaunch = async () => {
    if (selectedIds.size === 0) { toast.error("请至少选择一篇日记"); return; }
    setLaunching(true);
    try {
      const selected = diaries.filter((d) => selectedIds.has(d.id));
      const allTranslations: PodcastTranslation[] = [];
      for (const diary of selected) {
        try {
          const full = await getDiary(diary.id);
          full.translations.forEach((t) => {
            allTranslations.push({
              langCode: t.langCode, langName: t.langName,
              translatedText: t.translatedText, translationId: t.id,
            });
          });
        } catch { /* skip */ }
      }
      if (allTranslations.length === 0) { toast.error("所选日记暂无翻译内容"); return; }
      if (onLaunch) {
        onLaunch(allTranslations);
      } else {
        setPodcastTranslations(allTranslations);
      }
    } catch { toast.error("加载失败，请重试"); }
    finally { setLaunching(false); }
  };

  if (podcastTranslations && !onLaunch) {
    return <PodcastPlayer translations={podcastTranslations} onClose={onClose} />;
  }

  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end justify-center"
        onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
          transition={SPRING}
          className="w-full max-w-lg bg-white rounded-t-3xl flex flex-col overflow-hidden"
          style={{ maxHeight: "82svh", paddingBottom: "calc(env(safe-area-inset-bottom)+8px)" }}
          onClick={(e) => e.stopPropagation()}>
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)]/40 flex-shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-[var(--color-primary)]/10 flex items-center justify-center">
                <Radio className="w-4 h-4 text-[var(--color-primary)]" />
              </div>
              <div>
                <p className="font-[family:var(--font-heading)] font-semibold text-[var(--color-text-primary)]">历史播客</p>
                <p className="text-xs text-[var(--color-text-muted)]">选择要朗读的日记</p>
              </div>
            </div>
            <motion.button whileTap={{ scale: 0.88 }} onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-full bg-[var(--color-accent)]">
              <X className="w-4 h-4 text-[var(--color-text-secondary)]" />
            </motion.button>
          </div>

          {/* Select all / clear */}
          {diaries.length > 0 && (
            <div className="flex items-center justify-between px-5 py-2 border-b border-[var(--color-border)]/20 bg-[var(--color-accent)]/50 flex-shrink-0">
              <span className="text-xs text-[var(--color-text-muted)]">
                已选 {selectedIds.size} / {diaries.length} 篇
                {diaries.some(d => d.isLocked && !unlockedIds.has(d.id)) && (
                  <span className="ml-1 text-[var(--color-text-muted)] opacity-60">· 含锁定日记需解锁后选中</span>
                )}
              </span>
              <div className="flex gap-3">
                <button onClick={selectAll} className="text-xs text-[var(--color-primary)] font-medium">全选可用</button>
                <button onClick={clearAll} className="text-xs text-[var(--color-text-muted)]">清空</button>
              </div>
            </div>
          )}

          {/* List */}
          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="px-5 py-4 space-y-3">
                {[1,2,3].map((i) => <div key={i} className="h-16 bg-[var(--color-accent)] rounded-2xl animate-pulse" />)}
              </div>
            ) : diaries.length === 0 ? (
              <div className="text-center py-16">
                <p className="text-[var(--color-text-secondary)] text-sm">还没有历史日记</p>
              </div>
            ) : (
              <div className="px-5 py-3 space-y-2">
                {diaries.map((diary) => {
                  const isLocked = diary.isLocked && !unlockedIds.has(diary.id);
                  const selected = selectedIds.has(diary.id);
                  return (
                    <motion.button key={diary.id} whileTap={{ scale: 0.98 }}
                      onClick={() => handleToggle(diary)}
                      className={`w-full flex items-center gap-3 p-3.5 rounded-2xl border transition-all text-left ${
                        isLocked ? "border-[var(--color-border)]/30 bg-[var(--color-accent)]/40" :
                        selected ? "border-[var(--color-primary)]/50 bg-[var(--color-primary)]/5" :
                        "border-[var(--color-border)]/50 bg-white"
                      }`}>
                      {/* Checkbox or lock icon */}
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                        isLocked ? "border-[var(--color-border)] bg-[var(--color-accent)]" :
                        selected ? "bg-[var(--color-primary)] border-[var(--color-primary)]" :
                        "border-[var(--color-border)]"
                      }`}>
                        {isLocked ? <Lock className="w-2.5 h-2.5 text-[var(--color-text-muted)]" /> :
                         selected ? <Check className="w-3 h-3 text-white" /> : null}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className={`text-sm font-semibold font-[family:var(--font-heading)] ${
                            isLocked ? "text-[var(--color-text-muted)]" :
                            selected ? "text-[var(--color-primary)]" : "text-[var(--color-text-primary)]"
                          }`}>
                            {formatDate(diary.createdAt)}
                          </p>
                          {isLocked && <span className="text-[10px] text-[var(--color-text-muted)] bg-[var(--color-border)]/30 px-1.5 py-0.5 rounded-full">已锁定 · 点击解锁</span>}
                        </div>
                        <p className="text-xs text-[var(--color-text-muted)] truncate mt-0.5">
                          {isLocked ? "••••••••••••" : `${diary.content.slice(0,50)}${diary.content.length > 50 ? "…" : ""}`}
                        </p>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Launch */}
          <div className="px-5 pt-3 pb-4 border-t border-[var(--color-border)]/30 flex-shrink-0">
            <motion.button whileTap={{ scale: 0.97 }} onClick={handleLaunch}
              disabled={selectedIds.size === 0 || launching}
              className="w-full py-3.5 rounded-2xl bg-[var(--color-primary)] text-white font-semibold text-sm shadow-lg disabled:opacity-40 flex items-center justify-center gap-2">
              {launching
                ? <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                : <><Radio className="w-4 h-4" />开始播客（{selectedIds.size} 篇）</>}
            </motion.button>
          </div>
        </motion.div>
      </motion.div>

      {/* Unlock single diary modal */}
      <AnimatePresence>
        {unlockTarget !== null && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center px-6"
            onClick={(e) => { if (e.target === e.currentTarget) setUnlockTarget(null); }}>
            <motion.div initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ type: "spring", damping: 24, stiffness: 320 }}
              className="w-full max-w-sm bg-white rounded-3xl p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}>
              <div className="text-center">
                <div className="w-12 h-12 rounded-2xl bg-[var(--color-primary)]/10 flex items-center justify-center mx-auto mb-3">
                  <Lock className="w-5 h-5 text-[var(--color-primary)]" />
                </div>
                <p className="font-[family:var(--font-heading)] font-semibold text-[var(--color-text-primary)]">解锁日记加入播客</p>
                <p className="text-sm text-[var(--color-text-muted)] mt-1">输入日记密码</p>
              </div>
              <div className={`flex items-center gap-2 border-2 rounded-2xl px-4 py-3 transition-colors ${unlockError ? "border-red-400 bg-red-50" : "border-[var(--color-border)] focus-within:border-[var(--color-primary)]"}`}>
                <Lock className="w-4 h-4 text-[var(--color-text-muted)] flex-shrink-0" />
                <input type={showPin ? "text" : "password"} value={unlockPin}
                  onChange={(e) => { setUnlockPin(e.target.value); setUnlockError(false); }}
                  onKeyDown={(e) => e.key === "Enter" && handleUnlock()}
                  placeholder="输入密码" autoFocus
                  className="flex-1 outline-none bg-transparent text-sm text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)]" />
                <button type="button" onClick={() => setShowPin(!showPin)} className="text-[var(--color-text-muted)]">
                  {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {unlockError && <p className="text-xs text-red-500 -mt-2">密码错误，请重试</p>}
              <div className="flex gap-3">
                <motion.button whileTap={{ scale: 0.95 }} onClick={() => setUnlockTarget(null)}
                  className="flex-1 py-3 rounded-2xl border border-[var(--color-border)] text-[var(--color-text-secondary)] text-sm">取消</motion.button>
                <motion.button whileTap={{ scale: 0.95 }} onClick={handleUnlock}
                  className="flex-1 py-3 rounded-2xl bg-[var(--color-primary)] text-white text-sm font-semibold">解锁</motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
