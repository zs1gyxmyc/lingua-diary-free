"use client";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Plus, Trash2, Check } from "lucide-react";
import {
  getLanguages,
  addLanguage,
  removeLanguage,
  type UserLanguage,
} from "@/lib/api";
import { useSidebar } from "@/lib/context/sidebar-context";
import { toast } from "sonner";

const LANG_FLAGS: Record<string, string> = {
  en: "🇬🇧", ja: "🇯🇵", ko: "🇰🇷", es: "🇪🇸",
  fr: "🇫🇷", de: "🇩🇪", it: "🇮🇹", pt: "🇵🇹",
  ru: "🇷🇺", ar: "🇸🇦", th: "🇹🇭",
};

const LANG_COLORS: Record<string, string> = {
  en: "#4F9CF9", ja: "#FF6B6B", ko: "#5ECBAA", es: "#FFB347",
  fr: "#A78BFA", de: "#F87171", it: "#34D399", pt: "#60A5FA",
  ru: "#FBBF24", ar: "#F472B6", th: "#818CF8",
};

const PRESET_LANGS = [
  { langCode: "en", langName: "英语" },
  { langCode: "ja", langName: "日语" },
  { langCode: "ko", langName: "韩语" },
  { langCode: "es", langName: "西班牙语" },
  { langCode: "fr", langName: "法语" },
  { langCode: "de", langName: "德语" },
  { langCode: "it", langName: "意大利语" },
  { langCode: "pt", langName: "葡萄牙语" },
  { langCode: "ru", langName: "俄语" },
  { langCode: "ar", langName: "阿拉伯语" },
  { langCode: "th", langName: "泰语" },
];

interface Props {
  onClose: () => void;
  onLanguagesUpdated: (langs: UserLanguage[]) => void;
}

export function SettingsDrawer({ onClose, onLanguagesUpdated }: Props) {
  const { collapsed } = useSidebar();
  const sidebarW = collapsed ? 56 : 240;

  const [languages, setLanguages] = useState<UserLanguage[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPresets, setShowPresets] = useState(false);
  const [customCode, setCustomCode] = useState("");
  const [customName, setCustomName] = useState("");

  useEffect(() => {
    getLanguages()
      .then((langs) => {
        setLanguages(langs);
        onLanguagesUpdated(langs);
      })
      .catch(() => toast.error("加载语种失败"))
      .finally(() => setLoading(false));
  }, []);

  const handleAdd = async (langCode: string, langName: string) => {
    if (languages.find((l) => l.langCode === langCode)) {
      toast.info(`${langName} 已在列表中`);
      return;
    }
    try {
      await addLanguage(langCode, langName);
      const updated = await getLanguages();
      setLanguages(updated);
      onLanguagesUpdated(updated);
      toast.success(`已添加 ${langName}`);
    } catch {
      toast.error("添加失败");
    }
  };

  const handleRemove = async (langCode: string, langName: string) => {
    if (languages.length <= 1) {
      toast.error("至少保留一种语言");
      return;
    }
    try {
      await removeLanguage(langCode);
      const updated = await getLanguages();
      setLanguages(updated);
      onLanguagesUpdated(updated);
    } catch {
      toast.error("删除失败");
    }
  };

  const handleAddCustom = async () => {
    if (!customCode.trim() || !customName.trim()) {
      toast.error("请填写语言代码和名称");
      return;
    }
    await handleAdd(customCode.trim().toLowerCase(), customName.trim());
    setCustomCode("");
    setCustomName("");
  };

  const drawerContent = (
    <>
      <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)]">
        <h2 className="font-[family:var(--font-heading)] text-base font-semibold text-[var(--color-text-primary)] tracking-wide">
          目标语种管理
        </h2>
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={onClose}
          className="w-8 h-8 flex items-center justify-center rounded-full bg-white/60 text-[var(--color-text-muted)]"
        >
          <X className="w-4 h-4" />
        </motion.button>
      </div>

      <div className="flex-1 overflow-y-auto hide-scrollbar px-5 pb-8 pt-4 space-y-5">
        {/* Current languages */}
        <div>
          <p className="text-xs font-bold tracking-widest text-[var(--color-text-muted)] uppercase mb-3">当前语种</p>
          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 animate-pulse bg-white/60 rounded-2xl" />
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              <AnimatePresence>
                {languages.map((lang) => {
                  const color = LANG_COLORS[lang.langCode] ?? "#94A3B8";
                  const flag = LANG_FLAGS[lang.langCode] ?? "🌐";
                  return (
                    <motion.div
                      key={lang.langCode}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 10 }}
                      className="flex items-center justify-between bg-white/70 rounded-2xl px-4 py-3 border border-[var(--color-border)]"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm" style={{ backgroundColor: `${color}20` }}>
                          {flag}
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-[var(--color-text-primary)]">{lang.langName}</div>
                          <div className="text-[10px] uppercase tracking-widest text-[var(--color-text-muted)]">{lang.langCode}</div>
                        </div>
                      </div>
                      <motion.button
                        whileTap={{ scale: 0.85 }}
                        onClick={() => handleRemove(lang.langCode, lang.langName)}
                        className="w-7 h-7 flex items-center justify-center rounded-full bg-[var(--color-states-error)]/10 text-[var(--color-states-error)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </motion.button>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </div>

        {/* Preset languages */}
        <div>
          <button
            onClick={() => setShowPresets(!showPresets)}
            className="w-full flex items-center justify-between text-xs font-bold tracking-widest text-[var(--color-text-muted)] uppercase mb-3"
          >
            <span>从预设添加</span>
            <Plus className={`w-4 h-4 transition-transform ${showPresets ? "rotate-45" : ""}`} />
          </button>
          <AnimatePresence>
            {showPresets && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="grid grid-cols-2 gap-2">
                  {PRESET_LANGS.map((preset) => {
                    const isAdded = !!languages.find((l) => l.langCode === preset.langCode);
                    const color = LANG_COLORS[preset.langCode] ?? "#94A3B8";
                    const flag = LANG_FLAGS[preset.langCode] ?? "🌐";
                    return (
                      <motion.button
                        key={preset.langCode}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => !isAdded && handleAdd(preset.langCode, preset.langName)}
                        className="flex items-center gap-2 px-3 py-2.5 rounded-xl border transition-all"
                        style={{
                          backgroundColor: isAdded ? `${color}15` : "rgba(255,255,255,0.7)",
                          borderColor: isAdded ? `${color}50` : "var(--color-border)",
                          opacity: isAdded ? 0.7 : 1,
                        }}
                      >
                        <span className="text-base">{flag}</span>
                        <span className="text-xs font-semibold" style={{ color: isAdded ? color : "var(--color-text-primary)" }}>
                          {preset.langName}
                        </span>
                        {isAdded && <Check className="w-3 h-3 ml-auto" style={{ color }} />}
                      </motion.button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Custom add */}
        <div>
          <p className="text-xs font-bold tracking-widest text-[var(--color-text-muted)] uppercase mb-3">自定义添加</p>
          <div className="flex gap-2">
            <input
              value={customCode}
              onChange={(e) => setCustomCode(e.target.value)}
              placeholder="代码 (如 vi)"
              className="flex-1 px-3 py-2.5 bg-white/70 border border-[var(--color-border)] rounded-xl text-sm text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-primary)] transition-colors"
            />
            <input
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="名称 (如 越南语)"
              className="flex-1 px-3 py-2.5 bg-white/70 border border-[var(--color-border)] rounded-xl text-sm text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-primary)] transition-colors"
            />
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={handleAddCustom}
              className="px-3 py-2.5 bg-[var(--color-primary)] text-white rounded-xl"
            >
              <Plus className="w-4 h-4" />
            </motion.button>
          </div>
        </div>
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
        style={{ maxHeight: "88svh", touchAction: "pan-x" }}
      >
        <div className="w-10 h-1 bg-[var(--color-border)] rounded-full mx-auto mt-3 mb-2" />
        {drawerContent}
      </motion.div>

      {/* Desktop: panel from the left edge of content area (respects sidebar) */}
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
