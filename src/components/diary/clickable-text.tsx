"use client";
import { useRef, useCallback, useEffect } from "react";

interface Props {
  text: string;
  langCode: string;
  langName: string;
  onWordClick: (word: string, langCode: string, langName: string, sentence: string) => void;
}

function renderJapanese(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /([^\s（）\[\]\n]+?)(?:（([^）]+)）|\[([^\]]+)\])/g;
  let lastIdx = 0;
  let key = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    if (m.index > lastIdx) {
      parts.push(<span key={key++}>{text.slice(lastIdx, m.index)}</span>);
    }
    const kanji = m[1];
    const reading = m[2] ?? m[3];
    parts.push(
      <span key={key++} className="inline-flex items-baseline gap-0.5">
        <span>{kanji}</span>
        <span className="text-[0.6em] text-[var(--color-text-muted)] opacity-75 tracking-tight">[{reading}]</span>
      </span>
    );
    lastIdx = m.index + m[0].length;
  }
  if (lastIdx < text.length) {
    parts.push(<span key={key++}>{text.slice(lastIdx)}</span>);
  }
  return parts;
}

export function ClickableText({ text, langCode, langName, onWordClick }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastWordRef = useRef<string>("");

  const getSentence = useCallback((sel: string): string => {
    const idx = text.indexOf(sel);
    if (idx < 0) return text;
    const start = Math.max(0, text.lastIndexOf("\n", idx - 1) + 1);
    const endIdx = text.indexOf("\n", idx);
    const end = endIdx < 0 ? text.length : endIdx;
    return text.slice(start, end).trim();
  }, [text]);

  const tryTrigger = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;

    const raw = sel.toString().trim();
    if (!raw) return;

    const range = sel.getRangeAt(0);
    if (!containerRef.current?.contains(range.commonAncestorContainer)) return;

    const word = raw
      .replace(/（[^）]+）/g, "")
      .replace(/\[[^\]]+\]/g, "")
      .replace(/[（）\[\]]/g, "")
      .trim();
    if (!word) return;

    // Avoid re-triggering the same word
    if (word === lastWordRef.current) return;
    lastWordRef.current = word;

    sel.removeAllRanges();
    onWordClick(word, langCode, langName, getSentence(word));
  }, [langCode, langName, onWordClick, getSentence]);

  // Listen to selectionchange — debounce 800ms then auto-trigger
  useEffect(() => {
    const onSelectionChange = () => {
      const sel = window.getSelection();
      const raw = sel?.toString().trim() ?? "";

      // Reset last word when selection is cleared
      if (!raw) { lastWordRef.current = ""; }

      if (timerRef.current) clearTimeout(timerRef.current);
      if (!raw) return;

      // Check the selection is within our container
      if (sel && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        if (!containerRef.current?.contains(range.commonAncestorContainer)) return;
      }

      timerRef.current = setTimeout(tryTrigger, 800);
    };

    document.addEventListener("selectionchange", onSelectionChange);
    return () => {
      document.removeEventListener("selectionchange", onSelectionChange);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [tryTrigger]);

  return (
    <div
      ref={containerRef}
      className="text-[19px] leading-[2.0] tracking-wide text-[var(--color-text-primary)] select-text cursor-text"
      style={{ fontFamily: "var(--font-heading), serif" }}
    >
      <p className="text-[11px] text-[var(--color-text-muted)] mb-2 select-none">
        选中单词或短语，稍等片刻自动查词
      </p>
      {text.split("\n").map((line, li) => (
        <p key={li} className="mb-2">
          {langCode === "ja" ? renderJapanese(line) : line}
        </p>
      ))}
    </div>
  );
}
