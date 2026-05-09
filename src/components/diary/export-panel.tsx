"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Download, FileText, FileJson, Loader2 } from "lucide-react";
import { request } from "@/lib/api/request";
import { toast } from "sonner";

interface ExportDiary {
  id: number;
  content: string;
  isLocked: boolean;
  createdAt: string;
  translations: Array<{
    langCode: string;
    langName: string;
    translatedText: string;
    grammarNotes: string | null;
  }>;
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}

interface Props { onClose: () => void; }

export function ExportPanel({ onClose }: Props) {
  const [loading, setLoading] = useState(false);
  const [format, setFormat] = useState<"pdf" | "json">("pdf");

  const fetchData = async (): Promise<ExportDiary[] | null> => {
    try {
      const res = await request("/api/diaries/export");
      if (!res.ok) { toast.error("导出失败，请重试"); return null; }
      const data = await res.json();
      return data.diaries as ExportDiary[];
    } catch {
      toast.error("导出失败，请重试");
      return null;
    }
  };

  const handleExportJSON = async () => {
    setLoading(true);
    const data = await fetchData();
    if (!data) { setLoading(false); return; }

    const blob = new Blob(
      [JSON.stringify({ exportedAt: new Date().toISOString(), diaries: data }, null, 2)],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lingua-diary-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("JSON 已下载");
    setLoading(false);
  };

  const handleExportPDF = async () => {
    setLoading(true);
    const data = await fetchData();
    if (!data) { setLoading(false); return; }

    // Build HTML for print
    const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<title>多语种日记</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: "Noto Serif SC", "Source Han Serif", "SimSun", serif; color: #1a1a1a; background: #fff; }
  .cover { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; page-break-after: always; }
  .cover h1 { font-size: 2.5rem; font-weight: 700; color: #3D8B6E; margin-bottom: 0.5rem; }
  .cover p { font-size: 1rem; color: #666; }
  .diary { padding: 48px 56px; page-break-after: always; max-width: 800px; margin: 0 auto; }
  .diary-date { font-size: 0.75rem; font-weight: 700; letter-spacing: 0.15em; color: #3D8B6E; text-transform: uppercase; margin-bottom: 0.75rem; }
  .diary-content { font-size: 1.25rem; line-height: 2; color: #1a1a1a; margin-bottom: 2rem; border-bottom: 1px solid #e5e5e5; padding-bottom: 1.5rem; }
  .diary-locked { color: #999; font-style: italic; font-size: 1rem; }
  .translation { margin-top: 1.5rem; }
  .translation-lang { font-size: 0.65rem; font-weight: 700; letter-spacing: 0.12em; color: #999; text-transform: uppercase; margin-bottom: 0.5rem; }
  .translation-text { font-size: 1.05rem; line-height: 1.9; color: #333; }
  .grammar { margin-top: 1rem; padding: 0.75rem 1rem; background: #f5faf8; border-left: 3px solid #3D8B6E; border-radius: 4px; }
  .grammar-label { font-size: 0.6rem; font-weight: 700; letter-spacing: 0.12em; color: #3D8B6E; text-transform: uppercase; margin-bottom: 0.4rem; }
  .grammar-text { font-size: 0.85rem; color: #555; line-height: 1.7; white-space: pre-wrap; }
  @media print {
    .diary { padding: 32px 40px; }
  }
</style>
</head>
<body>
<div class="cover">
  <h1>多语种日记</h1>
  <p>导出于 ${new Date().toLocaleDateString("zh-CN")} · 共 ${data.length} 篇</p>
</div>
${data.map((d) => `
<div class="diary">
  <div class="diary-date">${formatDate(d.createdAt)}</div>
  ${d.isLocked
    ? `<div class="diary-content diary-locked">🔒 此日记已加密</div>`
    : `<div class="diary-content">${d.content.replace(/\n/g, "<br>")}</div>`
  }
  ${d.translations.map((t) => `
  <div class="translation">
    <div class="translation-lang">${t.langName}</div>
    <div class="translation-text">${t.translatedText.replace(/\n/g, "<br>")}</div>
    ${t.grammarNotes ? `
    <div class="grammar">
      <div class="grammar-label">语法精讲</div>
      <div class="grammar-text">${t.grammarNotes}</div>
    </div>` : ""}
  </div>`).join("")}
</div>`).join("")}
</body>
</html>`;

    const win = window.open("", "_blank");
    if (!win) { toast.error("请允许弹出窗口后重试"); setLoading(false); return; }
    win.document.write(html);
    win.document.close();
    win.onload = () => {
      setTimeout(() => {
        win.print();
        setLoading(false);
      }, 500);
    };
    toast.success("正在打开打印预览…");
    setLoading(false);
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center px-5"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <motion.div
        initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.92, opacity: 0 }}
        transition={{ type: "spring", damping: 24, stiffness: 320 }}
        className="w-full max-w-sm bg-white rounded-3xl p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-[family:var(--font-heading)] font-semibold text-[var(--color-text-primary)]">导出日记</h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">将所有日记导出备份</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-[var(--color-accent)] flex items-center justify-center text-[var(--color-text-muted)]">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Format selector */}
        <div className="grid grid-cols-2 gap-3">
          <button onClick={() => setFormat("pdf")}
            className={`flex flex-col items-center gap-2 p-4 rounded-2xl border-2 transition-all ${
              format === "pdf"
                ? "border-[var(--color-primary)] bg-[var(--color-primary)]/5"
                : "border-[var(--color-border)]/50 hover:border-[var(--color-primary)]/40"
            }`}>
            <FileText className={`w-6 h-6 ${format === "pdf" ? "text-[var(--color-primary)]" : "text-[var(--color-text-muted)]"}`} />
            <div>
              <p className={`text-sm font-semibold ${format === "pdf" ? "text-[var(--color-primary)]" : "text-[var(--color-text-secondary)]"}`}>PDF</p>
              <p className="text-[10px] text-[var(--color-text-muted)] mt-0.5">可打印、可保存</p>
            </div>
          </button>
          <button onClick={() => setFormat("json")}
            className={`flex flex-col items-center gap-2 p-4 rounded-2xl border-2 transition-all ${
              format === "json"
                ? "border-[var(--color-primary)] bg-[var(--color-primary)]/5"
                : "border-[var(--color-border)]/50 hover:border-[var(--color-primary)]/40"
            }`}>
            <FileJson className={`w-6 h-6 ${format === "json" ? "text-[var(--color-primary)]" : "text-[var(--color-text-muted)]"}`} />
            <div>
              <p className={`text-sm font-semibold ${format === "json" ? "text-[var(--color-primary)]" : "text-[var(--color-text-secondary)]"}`}>JSON</p>
              <p className="text-[10px] text-[var(--color-text-muted)] mt-0.5">完整数据备份</p>
            </div>
          </button>
        </div>

        <div className="text-xs text-[var(--color-text-muted)] bg-[var(--color-accent)]/60 rounded-xl px-3 py-2.5 leading-relaxed">
          {format === "pdf"
            ? "将在新窗口打开打印预览，选择「保存为 PDF」即可下载。包含原文、译文和语法精讲。"
            : "下载包含所有日记原文、译文、语法精讲的 JSON 文件，可用于备份或迁移。"}
        </div>

        <motion.button whileTap={{ scale: 0.96 }}
          onClick={format === "pdf" ? handleExportPDF : handleExportJSON}
          disabled={loading}
          className="w-full py-3.5 rounded-2xl bg-[var(--color-primary)] text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-60">
          {loading
            ? <><Loader2 className="w-4 h-4 animate-spin" /> 准备中…</>
            : <><Download className="w-4 h-4" /> 导出 {format.toUpperCase()}</>
          }
        </motion.button>
      </motion.div>
    </motion.div>
  );
}
