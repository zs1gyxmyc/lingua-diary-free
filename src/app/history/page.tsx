"use client";
import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence, PanInfo } from "framer-motion";
import { useAuthStore } from "@/stores/useAuthStore";
import { getDiaries, deleteDiary, updateDiary, type Diary } from "@/lib/api";
import { Trash2, Pencil, X, Check, Clock, Lock, LockOpen, Eye, EyeOff, BarChart2, CalendarDays, ChevronLeft, Search, Crown, Download } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { toggleDiaryLock, usePremium } from "@/lib/hooks/usePremium";
import { getLockPassword, DiaryLockScreen } from "@/components/diary/diary-lock-screen";
import { ExportPanel } from "@/components/diary/export-panel";

// ─── Edit log ────────────────────────────────────────────────────────────────
const EDIT_LOG_KEY = "lingua_edit_log";
const EDIT_LOG_PASSWORD_KEY = "lingua_edit_log_password";
interface EditLogEntry { diaryId: number; timestamp: string; oldContent: string; newContent: string; }
function loadEditLog(): EditLogEntry[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(EDIT_LOG_KEY) ?? "[]"); } catch { return []; }
}
function appendEditLog(e: EditLogEntry) {
  const log = loadEditLog(); log.push(e);
  if (typeof window !== "undefined") localStorage.setItem(EDIT_LOG_KEY, JSON.stringify(log.slice(-100)));
}
function getEditPassword() { return typeof window !== "undefined" ? localStorage.getItem(EDIT_LOG_PASSWORD_KEY) ?? "" : ""; }

// ─── Date helpers ─────────────────────────────────────────────────────────────
function formatDate(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const isToday = d.toDateString() === today.toDateString();
  const wk = ["周日","周一","周二","周三","周四","周五","周六"];
  const h = d.getHours().toString().padStart(2,"0");
  const m = d.getMinutes().toString().padStart(2,"0");
  const dateStr = isToday
    ? `今天`
    : `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日 · ${wk[d.getDay()]}`;
  return `${dateStr}  ${h}:${m}`;
}
function toDatetimeLocal(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => n.toString().padStart(2,"0");
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function formatTimestamp(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}/${d.getMonth()+1}/${d.getDate()} ${d.getHours().toString().padStart(2,"0")}:${d.getMinutes().toString().padStart(2,"0")}`;
}

// ─── Stats Panel ─────────────────────────────────────────────────────────────
function StatsPanel({ diaries, onClose }: { diaries: Diary[]; onClose: () => void }) {
  // Days with at least one diary
  const daySet = new Set(diaries.map((d) => new Date(d.createdAt as unknown as string).toDateString()));
  const totalDays = daySet.size;
  const totalEntries = diaries.length;

  // Hour distribution
  const hourCounts = Array(24).fill(0);
  diaries.forEach((d) => { hourCounts[new Date(d.createdAt as unknown as string).getHours()]++; });
  const peakHour = hourCounts.indexOf(Math.max(...hourCounts));
  const maxCount = Math.max(...hourCounts, 1);

  // Weekday distribution
  const wkNames = ["日","一","二","三","四","五","六"];
  const wkCounts = Array(7).fill(0);
  diaries.forEach((d) => { wkCounts[new Date(d.createdAt as unknown as string).getDay()]++; });
  const maxWk = Math.max(...wkCounts, 1);

  // Streak: consecutive days up to today
  const sortedDays = Array.from(daySet).map((s) => new Date(s)).sort((a,b) => b.getTime()-a.getTime());
  let streak = 0;
  const check = new Date(); check.setHours(0,0,0,0);
  for (const day of sortedDays) {
    const d2 = new Date(day); d2.setHours(0,0,0,0);
    if (d2.getTime() === check.getTime()) { streak++; check.setDate(check.getDate()-1); }
    else if (d2.getTime() < check.getTime()) break;
  }

  const peakLabel = peakHour < 12 ? `${peakHour}:00 上午` : peakHour < 18 ? `${peakHour}:00 下午` : `${peakHour}:00 晚上`;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <motion.div
        initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 28, stiffness: 320 }}
        className="w-full max-w-lg bg-white rounded-t-3xl flex flex-col overflow-hidden"
        style={{ maxHeight: "82svh", paddingBottom: "calc(env(safe-area-inset-bottom) + 8px)" }}
        onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)]/40 flex-shrink-0">
          <div className="flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-[var(--color-primary)]" />
            <span className="font-[family:var(--font-heading)] font-semibold text-[var(--color-text-primary)]">记录统计</span>
          </div>
          <motion.button whileTap={{ scale: 0.88 }} onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-[var(--color-accent)]">
            <X className="w-4 h-4 text-[var(--color-text-secondary)]" />
          </motion.button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {/* Summary cards */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "总篇数", value: totalEntries, unit: "篇" },
              { label: "记录天数", value: totalDays, unit: "天" },
              { label: "连续打卡", value: streak, unit: "天" },
            ].map((s) => (
              <div key={s.label} className="bg-[var(--color-accent)] rounded-2xl p-3 text-center">
                <div className="text-2xl font-bold text-[var(--color-primary)] font-[family:var(--font-heading)]">
                  {s.value}<span className="text-sm ml-0.5">{s.unit}</span>
                </div>
                <div className="text-[11px] text-[var(--color-text-muted)] mt-1">{s.label}</div>
              </div>
            ))}
          </div>

          {/* Hour distribution */}
          <div className="bg-[var(--color-accent)]/60 rounded-2xl p-4">
            <div className="text-xs font-bold tracking-widest text-[var(--color-text-muted)] uppercase mb-3">
              每日记录时段分布
            </div>
            <div className="flex items-end gap-0.5 h-16">
              {hourCounts.map((c, h) => (
                <div key={h} className="flex-1 flex flex-col items-center gap-0.5">
                  <div className="w-full rounded-t-sm transition-all"
                    style={{
                      height: `${(c / maxCount) * 52}px`,
                      backgroundColor: h === peakHour ? "var(--color-primary)" : `var(--color-primary)`,
                      opacity: c === 0 ? 0.08 : 0.15 + (c / maxCount) * 0.85,
                      minHeight: c > 0 ? 3 : 0,
                    }} />
                </div>
              ))}
            </div>
            <div className="flex justify-between text-[9px] text-[var(--color-text-muted)] mt-1 px-0.5">
              <span>0时</span><span>6时</span><span>12时</span><span>18时</span><span>23时</span>
            </div>
            <p className="text-xs text-[var(--color-text-secondary)] mt-2">
              最常记录时段：<span className="font-semibold text-[var(--color-primary)]">{peakLabel}</span>
            </p>
          </div>

          {/* Weekday distribution */}
          <div className="bg-[var(--color-accent)]/60 rounded-2xl p-4">
            <div className="text-xs font-bold tracking-widest text-[var(--color-text-muted)] uppercase mb-3">星期分布</div>
            <div className="flex items-end gap-2 h-16">
              {wkCounts.map((c, i) => (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  <div className="w-full rounded-t-lg"
                    style={{
                      height: `${(c / maxWk) * 44}px`,
                      backgroundColor: "var(--color-primary)",
                      opacity: c === 0 ? 0.08 : 0.2 + (c / maxWk) * 0.8,
                      minHeight: c > 0 ? 4 : 0,
                    }} />
                  <span className="text-[10px] text-[var(--color-text-muted)]">{wkNames[i]}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── Per-diary edit log panel ─────────────────────────────────────────────────
function DiaryEditLog({ diary, onClose }: { diary: Diary; onClose: () => void }) {
  const savedPw = getEditPassword();
  const [unlocked, setUnlocked] = useState(!savedPw);
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [pinError, setPinError] = useState(false);
  const [log, setLog] = useState<EditLogEntry[]>([]);

  const handleUnlock = () => {
    if (pin === savedPw) { setUnlocked(true); const all = loadEditLog(); setLog(all.filter((e) => e.diaryId === diary.id).reverse()); setPinError(false); }
    else { setPinError(true); setPin(""); }
  };
  useEffect(() => {
    if (unlocked) { const all = loadEditLog(); setLog(all.filter((e) => e.diaryId === diary.id).reverse()); }
  }, [unlocked, diary.id]);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 28, stiffness: 320 }}
        className="w-full max-w-lg bg-white rounded-t-3xl flex flex-col overflow-hidden"
        style={{ maxHeight: "78svh", paddingBottom: "calc(env(safe-area-inset-bottom) + 8px)" }}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)]/40 flex-shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[var(--color-primary)]" />
              <span className="font-[family:var(--font-heading)] font-semibold text-[var(--color-text-primary)]">编辑记录</span>
            </div>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5 ml-6">{diary.content.slice(0,24)}…</p>
          </div>
          <motion.button whileTap={{ scale: 0.88 }} onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-[var(--color-accent)]">
            <X className="w-4 h-4 text-[var(--color-text-secondary)]" />
          </motion.button>
        </div>
        {!unlocked ? (
          <div className="flex flex-col items-center justify-center flex-1 px-8 py-8 gap-5">
            <div className="w-14 h-14 rounded-full bg-[var(--color-accent)] flex items-center justify-center">
              <Lock className="w-6 h-6 text-[var(--color-primary)]" />
            </div>
            <div className="text-center">
              <p className="font-semibold text-[var(--color-text-primary)] mb-1">查看编辑记录</p>
              <p className="text-sm text-[var(--color-text-muted)]">输入你在设置中设置的密码</p>
            </div>
            <div className="w-full max-w-xs space-y-2">
              <div className={`flex items-center gap-2 border-2 rounded-xl px-4 py-3 transition-colors ${pinError ? "border-red-400 bg-red-50" : "border-[var(--color-border)] focus-within:border-[var(--color-primary)]"}`}>
                <Lock className="w-4 h-4 text-[var(--color-text-muted)] flex-shrink-0" />
                <input type={showPin ? "text" : "password"} value={pin}
                  onChange={(e) => { setPin(e.target.value); setPinError(false); }}
                  onKeyDown={(e) => { if (e.key==="Enter") handleUnlock(); }}
                  placeholder="输入密码" autoFocus
                  className="flex-1 outline-none bg-transparent text-sm text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)]" />
                <button type="button" onClick={() => setShowPin(!showPin)} className="text-[var(--color-text-muted)]">
                  {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {pinError && <p className="text-xs text-red-500 ml-1">密码错误</p>}
              {!savedPw && <p className="text-xs text-amber-600 ml-1">尚未设置密码，请前往「语种」页设置</p>}
            </div>
            <motion.button whileTap={{ scale: 0.96 }} onClick={handleUnlock} disabled={!savedPw}
              className="px-8 py-3 bg-[var(--color-primary)] text-white rounded-2xl text-sm font-semibold shadow-md disabled:opacity-40">
              解锁查看
            </motion.button>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
            {log.length === 0 ? (
              <div className="text-center py-14">
                <Clock className="w-10 h-10 text-[var(--color-text-muted)] mx-auto mb-3 opacity-30" />
                <p className="text-[var(--color-text-secondary)] text-sm">这篇日记还没有编辑记录</p>
              </div>
            ) : log.map((entry, i) => (
              <div key={i} className="border border-[var(--color-border)]/50 rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
                  <Clock className="w-3 h-3" /><span>{formatTimestamp(entry.timestamp)}</span>
                </div>
                <div className="space-y-1.5">
                  <div className="bg-red-50 rounded-xl px-3 py-2">
                    <p className="text-[10px] text-red-400 font-semibold mb-0.5 uppercase tracking-wide">修改前</p>
                    <p className="text-xs text-red-700 leading-relaxed">{entry.oldContent}</p>
                  </div>
                  <div className="bg-green-50 rounded-xl px-3 py-2">
                    <p className="text-[10px] text-green-500 font-semibold mb-0.5 uppercase tracking-wide">修改后</p>
                    <p className="text-xs text-green-800 leading-relaxed">{entry.newContent}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

// ─── Single Diary Row ─────────────────────────────────────────────────────────
function DiaryRow({
  diary,
  onDelete,
  onUpdated,
  onLockToggle,
  batchMode,
  batchSelected,
  onBatchToggle,
}: {
  diary: Diary;
  onDelete: (id: number, content: string) => Promise<void>;
  onUpdated: (id: number, newContent: string, newDate?: string) => void;
  onLockToggle: (id: number, locked: boolean) => void;
  batchMode: boolean;
  batchSelected: boolean;
  onBatchToggle: () => void;
}) {
  const [offsetX, setOffsetX] = useState(0);
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(diary.content);
  const [editDate, setEditDate] = useState(toDatetimeLocal(diary.createdAt as unknown as string));
  const [saving, setSaving] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [showUnlockModal, setShowUnlockModal] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Only show edit-log button if this diary has local edit history
  const [hasEditLog, setHasEditLog] = useState(false);
  useEffect(() => {
    const log = loadEditLog();
    setHasEditLog(log.some((e) => e.diaryId === diary.id));
  }, [diary.id]);

  const EDIT_SNAP = 72;
  const DEL_SNAP = -72;

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    // Snap to action zone or snap back — never leave floating
    if (info.offset.x >= EDIT_SNAP / 2) setOffsetX(EDIT_SNAP);
    else if (info.offset.x <= DEL_SNAP / 2) setOffsetX(DEL_SNAP);
    else setOffsetX(0); // always snap back if not far enough
  };

  const handleReset = () => setOffsetX(0);

  const handleEditStart = () => {
    setOffsetX(0);
    setEditContent(diary.content);
    setEditDate(toDatetimeLocal(diary.createdAt as unknown as string));
    setEditing(true);
    setTimeout(() => textareaRef.current?.focus(), 60);
  };

  const handleEditSave = async () => {
    const trimmed = editContent.trim();
    if (!trimmed || (trimmed === diary.content && editDate === toDatetimeLocal(diary.createdAt as unknown as string))) { setEditing(false); return; }
    if (trimmed.length > 500) { toast.error("日记不能超过 500 字"); return; }
    setSaving(true);
    try {
      appendEditLog({ diaryId: diary.id, timestamp: new Date().toISOString(), oldContent: diary.content, newContent: trimmed });
      const newDateISO = editDate ? new Date(editDate).toISOString() : undefined;
      await updateDiary(diary.id, trimmed, newDateISO);
      onUpdated(diary.id, trimmed, newDateISO);
      setEditing(false);
      toast.success("已保存，翻译正在后台更新…");
    } catch { toast.error("保存失败，请重试"); }
    finally { setSaving(false); }
  };

  return (
    <>
      <motion.div
        className="relative overflow-hidden rounded-2xl"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, x: -60 }}
      >
        {/* Action background: left=green edit, right=red delete */}
        <div className="absolute inset-0 rounded-2xl flex">
          <div className="w-1/2 h-full bg-[var(--color-primary)] rounded-l-2xl flex items-center justify-start pl-5">
            <motion.button whileTap={{ scale: 0.9 }} onClick={handleEditStart}
              className="flex flex-col items-center gap-0.5 text-white">
              <Pencil className="w-5 h-5" />
              <span className="text-[10px] font-semibold">编辑</span>
            </motion.button>
          </div>
          <div className="w-1/2 h-full bg-[var(--color-states-error)] rounded-r-2xl flex items-center justify-end pr-5">
            <motion.button whileTap={{ scale: 0.9 }} onClick={() => { handleReset(); onDelete(diary.id, diary.content); }}
              className="flex flex-col items-center gap-0.5 text-white">
              <Trash2 className="w-5 h-5" />
              <span className="text-[10px] font-semibold">删除</span>
            </motion.button>
          </div>
        </div>

        {/* Card */}
        <motion.div
          drag={editing || batchMode ? false : "x"}
          dragConstraints={{ left: DEL_SNAP, right: EDIT_SNAP }}
          dragElastic={0.05}
          animate={{ x: offsetX }}
          onDragEnd={handleDragEnd}
          onClick={batchMode ? onBatchToggle : undefined}
          className={`group relative border rounded-2xl p-4 bg-white shadow-sm transition-all overflow-hidden
            ${batchMode
              ? batchSelected
                ? "border-[var(--color-primary)] ring-2 ring-[var(--color-primary)]/30 bg-[var(--color-accent)]"
                : "border-[var(--color-border)]/60 hover:border-[var(--color-primary)]/40"
              : "border-[var(--color-border)]/60 hover:shadow-md"
            }`}
          style={{ touchAction: editing ? "auto" : "pan-y", cursor: batchMode ? "pointer" : "default" }}
        >
          {/* Batch-select checkmark */}
          {batchMode && (
            <div className={`absolute top-3 right-3 w-5 h-5 rounded-full border-2 flex items-center justify-center z-10 transition-colors
              ${batchSelected ? "bg-[var(--color-primary)] border-[var(--color-primary)]" : "border-[var(--color-border)] bg-white"}`}>
              {batchSelected && <Check className="w-3 h-3 text-white" />}
            </div>
          )}

          {editing ? (
            <div className="space-y-3">
              {/* Date picker */}
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-[var(--color-primary)] flex-shrink-0" />
                <input
                  type="datetime-local"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="flex-1 text-xs text-[var(--color-text-primary)] border border-[var(--color-border)] rounded-lg px-2 py-1.5 outline-none focus:border-[var(--color-primary)] bg-[var(--color-accent)]/50"
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--color-text-muted)]">内容</span>
                <span className={`text-xs ${editContent.length > 500 ? "text-red-500 font-semibold" : "text-[var(--color-text-muted)]"}`}>{editContent.length}/500</span>
              </div>
              <textarea ref={textareaRef} value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                rows={4} maxLength={520}
                className="w-full resize-none rounded-xl border border-[var(--color-primary)]/40 bg-[var(--color-accent)]/60 px-3 py-2.5 text-sm text-[var(--color-text-primary)] outline-none focus:border-[var(--color-primary)] font-[family:var(--font-heading)]"
                placeholder="修改日记内容…" />
              <p className="text-[11px] text-amber-600 bg-amber-50 rounded-lg px-2.5 py-1.5">保存后将重新翻译所有语种</p>
              <div className="flex gap-2">
                <motion.button whileTap={{ scale: 0.95 }} onClick={() => { setEditing(false); setEditContent(diary.content); }} disabled={saving}
                  className="flex-1 py-2.5 rounded-xl border border-[var(--color-border)] text-[var(--color-text-secondary)] text-sm font-medium">取消</motion.button>
                <motion.button whileTap={{ scale: 0.95 }} onClick={handleEditSave}
                  disabled={saving || editContent.length > 500}
                  className="flex-1 py-2.5 rounded-xl bg-[var(--color-primary)] text-white text-sm font-semibold disabled:opacity-50 flex items-center justify-center gap-1.5">
                  {saving ? <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> : <><Check className="w-4 h-4" /> 保存</>}
                </motion.button>
              </div>
            </div>
          ) : diary.isLocked && !unlocked ? (
            /* Locked — show compact row, tap lock to open unlock modal */
            <div className="flex items-center justify-between">
              <span className="font-[family:var(--font-heading)] font-semibold text-[15px] text-[var(--color-text-secondary)]">
                {formatDate(diary.createdAt as unknown as string)}
              </span>
              <motion.button whileTap={{ scale: 0.88 }}
                onClick={(e) => { e.stopPropagation(); setShowUnlockModal(true); }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--color-accent)] border border-[var(--color-border)]/50 text-[var(--color-text-muted)] text-xs">
                <Lock className="w-3.5 h-3.5" />
                已上锁
              </motion.button>
            </div>
          ) : (
            <Link href={`/deck/${diary.id}`}
              onClick={(e) => { if (offsetX !== 0) { e.preventDefault(); handleReset(); } }}
              className="block">
              <div className="flex justify-between items-start mb-2">
                <span className="font-[family:var(--font-heading)] font-semibold text-[15px] text-[var(--color-text-primary)] group-hover:text-[var(--color-primary)] transition-colors">
                  {formatDate(diary.createdAt as unknown as string)}
                </span>
                <div className="flex items-center gap-1.5">
                  {diary.isLocked && <Lock className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />}
                  <span className="text-[10px] uppercase tracking-widest text-[var(--color-text-muted)]">{diary.inputLang}</span>
                  {/* Lock/unlock button */}
                  <motion.button whileTap={{ scale: 0.85 }}
                    onClick={async (e) => {
                      e.preventDefault(); e.stopPropagation();
                      try {
                        await toggleDiaryLock(diary.id, !diary.isLocked);
                        onLockToggle(diary.id, !diary.isLocked);
                        toast.success(diary.isLocked ? "已解锁" : "已上锁");
                      } catch { toast.error("操作失败"); }
                    }}
                    className="hidden md:flex w-7 h-7 items-center justify-center rounded-full bg-[var(--color-accent)] text-[var(--color-text-muted)] opacity-0 group-hover:opacity-100 transition-opacity"
                    title={diary.isLocked ? "解锁" : "上锁"}>
                    {diary.isLocked ? <LockOpen className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  </motion.button>
                  {hasEditLog && (
                    <motion.button whileTap={{ scale: 0.85 }}
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShowLog(true); }}
                      className="hidden md:flex w-7 h-7 items-center justify-center rounded-full bg-[var(--color-accent)] text-[var(--color-text-muted)] opacity-0 group-hover:opacity-100 transition-opacity"
                      title="编辑记录">
                      <Clock className="w-3.5 h-3.5" />
                    </motion.button>
                  )}
                  <motion.button whileTap={{ scale: 0.85 }}
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleEditStart(); }}
                    className="hidden md:flex w-7 h-7 items-center justify-center rounded-full bg-[var(--color-accent)] text-[var(--color-primary)] opacity-0 group-hover:opacity-100 transition-opacity">
                    <Pencil className="w-3.5 h-3.5" />
                  </motion.button>
                  <motion.button whileTap={{ scale: 0.85 }}
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); onDelete(diary.id, diary.content); }}
                    className="hidden md:flex w-7 h-7 items-center justify-center rounded-full bg-[var(--color-states-error)]/10 text-[var(--color-states-error)] opacity-0 group-hover:opacity-100 transition-opacity">
                    <Trash2 className="w-3.5 h-3.5" />
                  </motion.button>
                </div>
              </div>
              <p className="text-[var(--color-text-secondary)] text-sm line-clamp-2 leading-relaxed font-[family:var(--font-heading)]">{diary.content}</p>
              {/* Mobile bottom row: lock + edit log */}
              <div className="flex items-center justify-between mt-1.5 md:hidden">
                <motion.button whileTap={{ scale: 0.9 }}
                  onClick={async (e) => {
                    e.preventDefault(); e.stopPropagation();
                    try {
                      await toggleDiaryLock(diary.id, !diary.isLocked);
                      onLockToggle(diary.id, !diary.isLocked);
                      toast.success(diary.isLocked ? "已解锁" : "已上锁");
                    } catch { toast.error("操作失败"); }
                  }}
                  className="flex items-center gap-1 text-[10px] text-[var(--color-text-muted)] opacity-60">
                  {diary.isLocked ? <LockOpen className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                  {diary.isLocked ? "解锁" : "上锁"}
                </motion.button>
                {hasEditLog && (
                  <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShowLog(true); }}
                    className="flex items-center gap-1 text-[10px] text-[var(--color-text-muted)] opacity-50">
                    <Clock className="w-3 h-3" /> 编辑记录
                  </button>
                )}
              </div>
            </Link>
          )}
        </motion.div>
      </motion.div>

      <AnimatePresence>
        {showLog && <DiaryEditLog diary={diary} onClose={() => setShowLog(false)} />}
      </AnimatePresence>

      {/* Unlock modal — bottom sheet */}
      <AnimatePresence>
        {showUnlockModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center"
            onClick={(e) => { if (e.target === e.currentTarget) setShowUnlockModal(false); }}>
            <motion.div
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 320 }}
              className="w-full max-w-lg bg-white rounded-t-3xl overflow-hidden"
              style={{ paddingBottom: "calc(env(safe-area-inset-bottom)+8px)" }}
              onClick={(e) => e.stopPropagation()}>
              <DiaryLockScreen
                title={`${formatDate(diary.createdAt as unknown as string)} · 已上锁`}
                subtitle="输入日记密码查看内容"
                onUnlock={() => { setUnlocked(true); setShowUnlockModal(false); }}
                onClose={() => setShowUnlockModal(false)}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function HistoryPage() {
  const { user, isLoaded } = useAuthStore();
  const router = useRouter();
  const loading = !isLoaded;
  const [diaries, setDiaries] = useState<Diary[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [showStats, setShowStats] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");


  // Batch-select state
  const [batchMode, setBatchMode] = useState(false);
  const [batchSelected, setBatchSelected] = useState<Set<number>>(new Set());

  const exitBatchMode = () => { setBatchMode(false); setBatchSelected(new Set()); };

  const handleBatchDelete = async () => {
    if (batchSelected.size === 0) return;
    const ids = Array.from(batchSelected);
    try {
      await Promise.all(ids.map((id) => {
        const d = diaries.find((x) => x.id === id);
        return deleteDiary(id).then(() => d);
      }));
      setDiaries((prev) => prev.filter((d) => !batchSelected.has(d.id)));
      toast.success(`已删除 ${ids.length} 篇日记`);
      exitBatchMode();
    } catch { toast.error("删除失败"); }
  };

  useEffect(() => {
    if (user) {
      getDiaries()
        .then((data) => {
          // Ensure descending order by createdAt (newest first)
          const sorted = [...data].sort((a, b) =>
            new Date(b.createdAt as unknown as string).getTime() -
            new Date(a.createdAt as unknown as string).getTime()
          );
          setDiaries(sorted);
        })
        .catch(() => toast.error("加载失败"))
        .finally(() => setDataLoading(false));
    } else if (!loading) { setDataLoading(false); }
  }, [user, loading]);

  const [showUnlockAllModal, setShowUnlockAllModal] = useState(false);
  const [unlockAllPin, setUnlockAllPin] = useState("");
  const [unlockAllError, setUnlockAllError] = useState(false);

  const handleDelete = async (id: number, content: string) => {
    try {
      await deleteDiary(id);
      setDiaries((prev) => prev.filter((d) => d.id !== id));
      toast.success("已删除");
    } catch { toast.error("删除失败"); }
  };

  const handleLockToggle = (id: number, locked: boolean) => {
    setDiaries((prev) => prev.map((d) => d.id === id ? { ...d, isLocked: locked } as typeof d : d));
  };

  const handleLockAll = async (locked: boolean) => {
    if (!locked) {
      // Unlocking all requires password verification
      setUnlockAllPin("");
      setUnlockAllError(false);
      setShowUnlockAllModal(true);
      return;
    }
    // Locking all — no password needed
    try {
      await toggleDiaryLock("all", true);
      setDiaries((prev) => prev.map((d) => ({ ...d, isLocked: true } as typeof d)));
      toast.success("全部日记已上锁");
    } catch { toast.error("操作失败"); }
  };

  const confirmUnlockAll = async () => {
    const savedPw = getLockPassword();
    if (savedPw && unlockAllPin !== savedPw) {
      setUnlockAllError(true);
      setUnlockAllPin("");
      return;
    }
    try {
      await toggleDiaryLock("all", false);
      setDiaries((prev) => prev.map((d) => ({ ...d, isLocked: false } as typeof d)));
      setShowUnlockAllModal(false);
      toast.success("全部日记已解锁");
    } catch { toast.error("操作失败"); }
  };

  const handleUpdated = (id: number, newContent: string, newDate?: string) => {
    setDiaries((prev) => {
      const updated = prev.map((d) => {
        if (d.id !== id) return d;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return { ...d, content: newContent, ...(newDate ? { createdAt: newDate as any } : {}) };
      });
      return [...updated].sort((a, b) =>
        new Date(b.createdAt as unknown as string).getTime() -
        new Date(a.createdAt as unknown as string).getTime()
      );
    });
  };

  // Search filter (case-insensitive, matches diary content)
  const q = searchQuery.trim().toLowerCase();
  const filteredDiaries = q
    ? diaries.filter((d) => d.content.toLowerCase().includes(q))
    : diaries;

  if (loading || dataLoading) {
    return (
      <div className="min-h-svh bg-[var(--color-accent)] px-5 pt-4">
        <div className="h-7 w-36 bg-white/60 rounded-xl animate-pulse mb-6" />
        <div className="space-y-3">{[1,2,3,4].map((i) => <div key={i} className="h-20 bg-white/60 rounded-2xl animate-pulse" />)}</div>
      </div>
    );
  }

  if (!loading && !user) {
    return (
      <div className="min-h-svh bg-[var(--color-accent)] flex flex-col items-center justify-center gap-5 px-5">
        <div className="text-5xl">📖</div>
        <div className="text-center">
          <div className="font-[family:var(--font-heading)] text-xl font-semibold text-[var(--color-text-primary)] mb-2">查看历史日记</div>
          <p className="text-sm text-[var(--color-text-muted)]">登录后查看你的所有学习记录</p>
        </div>
        <motion.button whileTap={{ scale: 0.96 }}
            onClick={() => router.push("/login")}
            className="px-8 py-3 bg-[var(--color-primary)] text-white rounded-2xl font-semibold text-sm shadow-lg">登录</motion.button>
      </div>
    );
  }

  return (
    <>
      <div className="min-h-svh bg-[var(--color-accent)] flex flex-col">
        <div className="flex-shrink-0" style={{ height: "env(safe-area-inset-top)" }} />
        {/* Header — return + title + search + stats */}
        <div className="px-5 pt-12 pb-3 border-b border-[var(--color-border)]/30">
          <div className="flex items-center gap-2">
            {/* Back button */}
            <Link href="/" className="md:hidden flex-shrink-0">
              <motion.div whileTap={{ scale: 0.9 }}
                className="flex items-center gap-0.5 text-[var(--color-primary)] font-semibold text-sm h-9 pr-2">
                <ChevronLeft className="w-5 h-5" />
                <span className="text-xs">返回</span>
              </motion.div>
            </Link>
            <h1 className="font-[family:var(--font-heading)] font-semibold text-xl text-[var(--color-text-primary)] flex-1">日记</h1>
            {/* Search toggle */}
            <motion.button whileTap={{ scale: 0.92 }}
              onClick={() => { setSearching((v) => !v); setSearchQuery(""); }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs flex-shrink-0 transition-colors ${
                searching
                  ? "bg-[var(--color-primary)] border-[var(--color-primary)] text-white"
                  : "bg-white/70 border-[var(--color-border)]/50 text-[var(--color-text-muted)] hover:text-[var(--color-primary)]"
              }`}>
              <Search className="w-3.5 h-3.5" />搜索
            </motion.button>
            <motion.button whileTap={{ scale: 0.92 }} onClick={() => setShowStats(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/70 border border-[var(--color-border)]/50 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-primary)] transition-colors flex-shrink-0">
              <BarChart2 className="w-3.5 h-3.5" />统计
            </motion.button>
            <motion.button whileTap={{ scale: 0.92 }} onClick={() => setShowExport(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/70 border border-[var(--color-border)]/50 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-primary)] transition-colors flex-shrink-0">
              <Download className="w-3.5 h-3.5" />导出
            </motion.button>
          </div>

          {/* Search input — expands when searching */}
          <AnimatePresence>
            {searching && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="overflow-hidden"
              >
                <div className="flex items-center gap-2 mt-3 border border-[var(--color-primary)]/40 rounded-2xl bg-white px-3 py-2.5 focus-within:border-[var(--color-primary)] transition-colors">
                  <Search className="w-4 h-4 text-[var(--color-text-muted)] flex-shrink-0" />
                  <input
                    autoFocus
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="搜索日记内容…"
                    className="flex-1 outline-none text-sm text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] bg-transparent"
                  />
                  {searchQuery && (
                    <button onClick={() => setSearchQuery("")} className="text-[var(--color-text-muted)]">
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                {searchQuery && (
                  <p className="text-xs text-[var(--color-text-muted)] mt-1.5 px-1">
                    找到 {filteredDiaries.length} 条结果
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {!searching && diaries.length > 0 && (
            <p className="text-xs text-[var(--color-text-muted)] mt-1">
              共 {diaries.length} 篇 · 右滑编辑，左滑删除
              {" · "}
              <button onClick={() => handleLockAll(true)} className="text-[var(--color-primary)] underline underline-offset-1">全部上锁</button>
              {" / "}
              <button onClick={() => handleLockAll(false)} className="text-[var(--color-text-muted)] underline underline-offset-1">解锁</button>
              {" · "}
              <button onClick={() => { setBatchMode(true); setBatchSelected(new Set()); }}
                className="text-[var(--color-states-error)] underline underline-offset-1">批量删除</button>
            </p>
          )}
        </div>

        {/* List */}
        <div className="flex-1 px-5 py-4 space-y-3 overflow-y-auto hide-scrollbar pb-8">
          {filteredDiaries.length === 0 && diaries.length === 0 ? (
            <div className="text-center py-20 flex flex-col items-center gap-3">
              <div className="text-5xl">✍️</div>
              <p className="text-[var(--color-text-secondary)] font-[family:var(--font-heading)] text-base">还没有日记记录</p>
              <p className="text-sm text-[var(--color-text-muted)]">写下今天的第一篇日记吧</p>
              <Link href="/"><motion.button whileTap={{ scale: 0.95 }}
                className="mt-2 px-6 py-2.5 bg-[var(--color-primary)] text-white rounded-2xl text-sm font-medium">开始写作</motion.button></Link>
            </div>
          ) : filteredDiaries.length === 0 ? (
            <div className="text-center py-16 flex flex-col items-center gap-3">
              <Search className="w-10 h-10 text-[var(--color-text-muted)] opacity-30" />
              <p className="text-[var(--color-text-secondary)] text-sm">没有找到包含「{searchQuery}」的日记</p>
              <motion.button whileTap={{ scale: 0.95 }} onClick={() => setSearchQuery("")}
                className="text-xs text-[var(--color-primary)] underline underline-offset-2">
                清空搜索
              </motion.button>
            </div>
          ) : (
            <>
              {/* Batch-mode action bar */}
              <AnimatePresence>
                {batchMode && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                    className="flex items-center justify-between px-1 pb-3">
                    <span className="text-sm text-[var(--color-text-muted)]">
                      已选 <span className="font-semibold text-[var(--color-text-primary)]">{batchSelected.size}</span> 篇
                    </span>
                    <div className="flex items-center gap-2">
                      <motion.button whileTap={{ scale: 0.93 }} onClick={() => {
                        if (batchSelected.size === filteredDiaries.length) setBatchSelected(new Set());
                        else setBatchSelected(new Set(filteredDiaries.map((d) => d.id)));
                      }}
                        className="text-xs px-3 py-1.5 rounded-xl bg-[var(--color-accent)] text-[var(--color-text-secondary)] border border-[var(--color-border)]/50">
                        {batchSelected.size === filteredDiaries.length ? "取消全选" : "全选"}
                      </motion.button>
                      <motion.button whileTap={{ scale: 0.93 }} onClick={exitBatchMode}
                        className="text-xs px-3 py-1.5 rounded-xl bg-[var(--color-accent)] text-[var(--color-text-secondary)] border border-[var(--color-border)]/50">
                        取消
                      </motion.button>
                      <motion.button whileTap={{ scale: 0.93 }} onClick={handleBatchDelete}
                        disabled={batchSelected.size === 0}
                        className="text-xs px-3 py-1.5 rounded-xl bg-red-500 text-white disabled:opacity-40">
                        删除 {batchSelected.size > 0 ? `(${batchSelected.size})` : ""}
                      </motion.button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence>
                {filteredDiaries.map((diary) => (
                  <DiaryRow key={diary.id} diary={diary} onDelete={handleDelete} onUpdated={handleUpdated}
                    onLockToggle={handleLockToggle}
                    batchMode={batchMode}
                    batchSelected={batchSelected.has(diary.id)}
                    onBatchToggle={() => setBatchSelected((prev) => {
                      const next = new Set(prev);
                      next.has(diary.id) ? next.delete(diary.id) : next.add(diary.id);
                      return next;
                    })} />
                ))}
              </AnimatePresence>
            </>
          )}
        </div>
      </div>

      <AnimatePresence>
        {showStats && <StatsPanel diaries={diaries} onClose={() => setShowStats(false)} />}
      </AnimatePresence>
      <AnimatePresence>
        {showExport && <ExportPanel onClose={() => setShowExport(false)} />}
      </AnimatePresence>
      <AnimatePresence>
      </AnimatePresence>

      {/* Unlock-all password modal */}
      <AnimatePresence>
        {showUnlockAllModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center px-6"
            onClick={(e) => { if (e.target === e.currentTarget) setShowUnlockAllModal(false); }}>
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.92, opacity: 0 }}
              transition={{ type: "spring", damping: 24, stiffness: 320 }}
              className="w-full max-w-sm bg-white rounded-3xl p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}>
              <div className="text-center">
                <div className="w-12 h-12 rounded-2xl bg-[var(--color-primary)]/10 flex items-center justify-center mx-auto mb-3">
                  <LockOpen className="w-5 h-5 text-[var(--color-primary)]" />
                </div>
                <p className="font-[family:var(--font-heading)] font-semibold text-[var(--color-text-primary)]">解锁全部日记</p>
                <p className="text-sm text-[var(--color-text-muted)] mt-1">请输入日记密码确认</p>
              </div>
              <div className={`flex items-center gap-2 border-2 rounded-2xl px-4 py-3 transition-colors ${unlockAllError ? "border-red-400 bg-red-50" : "border-[var(--color-border)] focus-within:border-[var(--color-primary)]"}`}>
                <Lock className="w-4 h-4 text-[var(--color-text-muted)] flex-shrink-0" />
                <input type="password" value={unlockAllPin}
                  onChange={(e) => { setUnlockAllPin(e.target.value); setUnlockAllError(false); }}
                  onKeyDown={(e) => e.key === "Enter" && confirmUnlockAll()}
                  placeholder="输入密码" autoFocus
                  className="flex-1 outline-none bg-transparent text-sm text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)]" />
              </div>
              {unlockAllError && <p className="text-xs text-red-500 -mt-2">密码错误，请重试</p>}
              <div className="flex gap-3">
                <motion.button whileTap={{ scale: 0.95 }} onClick={() => setShowUnlockAllModal(false)}
                  className="flex-1 py-3 rounded-2xl border border-[var(--color-border)] text-[var(--color-text-secondary)] text-sm">
                  取消
                </motion.button>
                <motion.button whileTap={{ scale: 0.95 }} onClick={confirmUnlockAll}
                  className="flex-1 py-3 rounded-2xl bg-[var(--color-primary)] text-white text-sm font-semibold">
                  确认解锁
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
