"use client";
import { motion } from "framer-motion";

const LANG_FLAGS: Record<string, string> = {
  en: "🇬🇧",
  ja: "🇯🇵",
  ko: "🇰🇷",
  es: "🇪🇸",
  fr: "🇫🇷",
  de: "🇩🇪",
  it: "🇮🇹",
  pt: "🇵🇹",
  ru: "🇷🇺",
  ar: "🇸🇦",
  th: "🇹🇭",
  zh: "🇨🇳",
};

interface Props {
  langCode: string;
  langName: string;
  color?: string;
  showName?: boolean;
  onRemove?: () => void;
}

export function LanguageChip({ langCode, langName, color, showName, onRemove }: Props) {
  const flag = LANG_FLAGS[langCode] ?? "🌐";
  return (
    <motion.div
      whileTap={{ scale: 0.9 }}
      className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border"
      style={{
        backgroundColor: color ? `${color}18` : "rgba(73, 94, 124, 0.08)",
        borderColor: color ? `${color}40` : "var(--color-border)",
        color: color ?? "var(--color-text-secondary)",
      }}
    >
      <span>{flag}</span>
      {showName && <span>{langName}</span>}
    </motion.div>
  );
}
