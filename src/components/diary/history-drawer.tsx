"use client";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Trash2 } from "lucide-react";
import { getDiaries, deleteDiary, type Diary } from "@/lib/api";
import { useSidebar } from "@/lib/context/sidebar-context";
import Link from "next/link";
import { toast } from "sonner";

function formatDate(iso: string) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

interface Props {
  onClose: () => void;
}

export function HistoryDrawer({ onClose }: Props) {
  const { collapsed } = useSidebar();
  const sidebarW = collapsed ? 56 : 240;

  const [diaries, setDiaries] = useState<Diary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getDiaries()
      .then(setDiaries)
      .catch(() => toast.error("加载历史记录失败"))
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = async (id: number, content: string) => {
    if (!confirm("确定删除这篇日记吗？")) return;
    try {
      await deleteDiary(id);
      setDiaries((prev) => prev.filter((d) => d.id !== id));
      toast.success("已删除");
    } catch {
      toast.error("删除失败");
    }
  };

  const drawerContent = (
    <>
      <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)]">
        <h2 className="font-[family:var(--font-heading)] text-base font-semibold text-[var(--color-text-primary)] tracking-wide">
          历史日记
        </h2>
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={onClose}
          className="w-8 h-8 flex items-center justify-center rounded-full bg-white/60 text-[var(--color-text-muted)]"
        >
          <X className="w-4 h-4" />
        </motion.button>
      </div>

      <div className="flex-1 overflow-y-auto hide-scrollbar px-5 pb-8 pt-3 space-y-3">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse">
                <div className="h-20 bg-white/60 rounded-2xl" />
              </div>
            ))}
          </div>
        ) : diaries.length === 0 ? (
          <div className="text-center py-12 text-[var(--color-text-muted)]">
            <div className="text-4xl mb-3">📖</div>
            <p className="text-sm">还没有日记记录</p>
            <p className="text-xs mt-1">写下今天的第一篇吧</p>
          </div>
        ) : (
          diaries.map((diary) => (
            <div
              key={diary.id}
              className="group relative bg-white/70 rounded-2xl p-4 border border-[var(--color-border)] shadow-sm"
            >
              <Link href={`/deck/${diary.id}`} onClick={onClose} className="block">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-[var(--color-primary)] tracking-wide">
                    {formatDate(diary.createdAt)}
                  </span>
                  <span className="text-[10px] text-[var(--color-text-muted)] uppercase tracking-widest">
                    {diary.inputLang}
                  </span>
                </div>
                <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed line-clamp-2 font-[family:var(--font-heading)]">
                  {diary.content}
                </p>
              </Link>
              <motion.button
                whileTap={{ scale: 0.9 }}
                onClick={() => handleDelete(diary.id, diary.content)}
                className="absolute top-3 right-3 w-7 h-7 flex items-center justify-center rounded-full bg-[var(--color-states-error)]/10 text-[var(--color-states-error)] opacity-0 group-hover:opacity-100 transition-opacity"
                aria-label="删除"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </motion.button>
            </div>
          ))
        )}
      </div>
    </>
  );

  return (
    <>
      {/* Overlay */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/30 backdrop-blur-sm z-40"
        onClick={onClose}
      />

      {/* Mobile: bottom sheet */}
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring" as const, stiffness: 380, damping: 38 }}
        drag="y"
        dragConstraints={{ top: 0 }}
        dragElastic={0.15}
        onDragEnd={(_, info) => {
          if (info.offset.y > 100 || info.velocity.y > 500) onClose();
        }}
        className="md:hidden fixed bottom-0 left-0 right-0 bg-[var(--color-accent)] rounded-t-3xl z-50 flex flex-col"
        style={{ maxHeight: "85svh", touchAction: "pan-x" }}
      >
        <div className="w-10 h-1 bg-[var(--color-border)] rounded-full mx-auto mt-3 mb-2" />
        {drawerContent}
      </motion.div>

      {/* Desktop: side panel, left-aligned with content area */}
      <motion.div
        initial={{ x: -20, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: -20, opacity: 0 }}
        transition={{ type: "spring" as const, stiffness: 380, damping: 38 }}
        className="hidden md:flex fixed top-0 bottom-0 bg-[var(--color-accent)] shadow-2xl z-50 flex-col border-r border-[var(--color-border)]"
        style={{ left: sidebarW, width: 360 }}
      >
        {drawerContent}
      </motion.div>
    </>
  );
}
