"use client";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ChevronDown, Eye, EyeOff, Check, Cpu, Volume2, Globe, BookOpen } from "lucide-react";
import { loadAPIConfig, saveAPIConfig, type APIConfig, type TranslationProvider, type AIProvider, type DictProvider, type TTSProvider } from "@/lib/api-config";
import { toast } from "sonner";

const SPRING = { type: "spring" as const, stiffness: 320, damping: 30 };

const TTS_VOICES = ["alloy", "echo", "fable", "onyx", "nova", "shimmer"];

interface SectionProps {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}
function Section({ icon, title, subtitle, children }: SectionProps) {
  return (
    <div className="bg-white/80 rounded-[22px] overflow-hidden shadow-sm border border-[var(--color-border)]/40">
      <div className="px-4 pt-4 pb-3 border-b border-[var(--color-border)]/20">
        <div className="flex items-center gap-2">
          <div className="text-[var(--color-primary)]">{icon}</div>
          <span className="font-[family:var(--font-heading)] font-semibold text-[15px] text-[var(--color-text-primary)]">{title}</span>
        </div>
        <p className="text-xs text-[var(--color-text-muted)] mt-1">{subtitle}</p>
      </div>
      <div className="px-4 py-3 space-y-3">{children}</div>
    </div>
  );
}

interface ProviderRadioProps<T extends string> {
  options: Array<{ value: T; label: string; desc: string }>;
  value: T;
  onChange: (v: T) => void;
}
function ProviderRadio<T extends string>({ options, value, onChange }: ProviderRadioProps<T>) {
  return (
    <div className="space-y-2">
      {options.map((opt) => (
        <motion.button key={opt.value} whileTap={{ scale: 0.99 }}
          onClick={() => onChange(opt.value)}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border text-left transition-all ${
            value === opt.value
              ? "border-[var(--color-primary)]/60 bg-[var(--color-primary)]/5"
              : "border-[var(--color-border)]/50 bg-[var(--color-accent)]/40"
          }`}>
          <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
            value === opt.value ? "border-[var(--color-primary)] bg-[var(--color-primary)]" : "border-[var(--color-border)]"
          }`}>
            {value === opt.value && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-[var(--color-text-primary)]">{opt.label}</p>
            <p className="text-xs text-[var(--color-text-muted)] truncate">{opt.desc}</p>
          </div>
        </motion.button>
      ))}
    </div>
  );
}

interface KeyFieldProps {
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
}
function KeyField({ label, placeholder, value, onChange }: KeyFieldProps) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <p className="text-xs text-[var(--color-text-muted)] mb-1.5">{label}</p>
      <div className="flex items-center gap-2 border border-[var(--color-border)] rounded-xl px-3 py-2.5 focus-within:border-[var(--color-primary)] transition-colors bg-white">
        <input type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="flex-1 outline-none bg-transparent text-sm text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)]" />
        <button type="button" onClick={() => setShow(!show)} className="text-[var(--color-text-muted)]">
          {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}

function TextField({ label, placeholder, value, onChange }: { label: string; placeholder: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <p className="text-xs text-[var(--color-text-muted)] mb-1.5">{label}</p>
      <input type="text" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className="w-full border border-[var(--color-border)] rounded-xl px-3 py-2.5 text-sm text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] outline-none focus:border-[var(--color-primary)] bg-white" />
    </div>
  );
}

interface Props { onClose: () => void; }

export function APIConfigPanel({ onClose }: Props) {
  const [cfg, setCfg] = useState<APIConfig>(loadAPIConfig);
  const [saved, setSaved] = useState(false);

  const update = (patch: Partial<APIConfig>) => setCfg((prev) => ({ ...prev, ...patch }));

  const handleSave = () => {
    saveAPIConfig(cfg);
    setSaved(true);
    toast.success("API 设置已保存");
    setTimeout(() => { setSaved(false); onClose(); }, 800);
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <motion.div
        initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
        transition={SPRING}
        className="w-full max-w-lg bg-[var(--color-accent)] rounded-t-3xl flex flex-col overflow-hidden"
        style={{ maxHeight: "92svh", paddingBottom: "calc(env(safe-area-inset-bottom)+8px)" }}
        onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)]/40 bg-white/60 flex-shrink-0">
          <div>
            <p className="font-[family:var(--font-heading)] font-semibold text-[var(--color-text-primary)]">API 来源设置</p>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">配置翻译、问答、词典、朗读的服务来源</p>
          </div>
          <motion.button whileTap={{ scale: 0.88 }} onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-[var(--color-accent)]">
            <X className="w-4 h-4 text-[var(--color-text-secondary)]" />
          </motion.button>
        </div>

        <div className="flex-1 overflow-y-auto hide-scrollbar px-5 py-4 space-y-4">

          {/* Translation */}
          <Section icon={<Globe className="w-4 h-4" />} title="翻译来源"
            subtitle="控制日记翻译成各语种时使用的服务">
            <ProviderRadio<TranslationProvider>
              value={cfg.translationProvider}
              onChange={(v) => update({ translationProvider: v })}
              options={[
                { value: "mymemory", label: "MyMemory 免费翻译", desc: "无需 API Key，每日 1000 次，纯翻译无语法讲解" },
                { value: "custom", label: "自定义 API（OpenAI-compatible）", desc: "OpenAI / DeepSeek / Groq 等兼容接口" },
              ]}
            />
            {cfg.translationProvider === "custom" && (
              <div className="space-y-2 pt-1">
                <TextField label="Base URL" placeholder="https://api.openai.com/v1" value={cfg.translationCustomBaseUrl} onChange={(v) => update({ translationCustomBaseUrl: v })} />
                <KeyField label="API Key" placeholder="sk-..." value={cfg.translationCustomKey} onChange={(v) => update({ translationCustomKey: v })} />
                <TextField label="模型名称" placeholder="gpt-4o-mini" value={cfg.translationCustomModel} onChange={(v) => update({ translationCustomModel: v })} />
              </div>
            )}
          </Section>

          {/* AI QA + Grammar */}
          <Section icon={<Cpu className="w-4 h-4" />} title="AI 问答 & 语法讲解"
            subtitle="控制翻译卡片的 QA 问答和语法精讲刷新">
            <ProviderRadio<AIProvider>
              value={cfg.aiProvider}
              onChange={(v) => update({ aiProvider: v })}
              options={[
                { value: "custom", label: "自定义 API（OpenAI-compatible）", desc: "OpenAI / DeepSeek / Groq 等兼容接口" },
              ]}
            />
            {cfg.aiProvider === "custom" && (
              <div className="space-y-2 pt-1">
                <TextField label="Base URL" placeholder="https://api.openai.com/v1" value={cfg.aiCustomBaseUrl} onChange={(v) => update({ aiCustomBaseUrl: v })} />
                <KeyField label="API Key" placeholder="sk-..." value={cfg.aiCustomKey} onChange={(v) => update({ aiCustomKey: v })} />
                <TextField label="模型名称" placeholder="gpt-4o-mini" value={cfg.aiCustomModel} onChange={(v) => update({ aiCustomModel: v })} />
              </div>
            )}
          </Section>

          {/* Dictionary */}
          <Section icon={<BookOpen className="w-4 h-4" />} title="词典 & 单词查询"
            subtitle="控制选中单词后弹窗的查词来源">
            <ProviderRadio<DictProvider>
              value={cfg.dictProvider}
              onChange={(v) => update({ dictProvider: v })}
              options={[
                { value: "freedict", label: "Free Dictionary API（英语）", desc: "英语专用免费词典，无 Key，其他语种自动回退 AI" },
                { value: "custom", label: "自定义 API（OpenAI-compatible）", desc: "使用自己的大模型 API 进行查词" },
              ]}
            />
            {cfg.dictProvider === "custom" && (
              <div className="space-y-2 pt-1">
                <TextField label="Base URL" placeholder="https://api.openai.com/v1" value={cfg.dictCustomBaseUrl} onChange={(v) => update({ dictCustomBaseUrl: v })} />
                <KeyField label="API Key" placeholder="sk-..." value={cfg.dictCustomKey} onChange={(v) => update({ dictCustomKey: v })} />
                <TextField label="模型名称" placeholder="gpt-4o-mini" value={cfg.dictCustomModel} onChange={(v) => update({ dictCustomModel: v })} />
              </div>
            )}
          </Section>

          {/* TTS */}
          <Section icon={<Volume2 className="w-4 h-4" />} title="朗读 (TTS) 来源"
            subtitle="控制翻译文章和播客的朗读服务">
            <ProviderRadio<TTSProvider>
              value={cfg.ttsProvider}
              onChange={(v) => update({ ttsProvider: v })}
              options={[
                { value: "google", label: "Google TTS（非官方）", desc: "免费，但为非官方接口，稳定性不保证" },
                { value: "webspeech", label: "浏览器内置 Web Speech", desc: "完全免费稳定，无需 Key，音质依设备而定" },
                { value: "openai", label: "OpenAI TTS API", desc: "音质最佳，需要 OpenAI API Key，按字符计费" },
              ]}
            />
            {cfg.ttsProvider === "openai" && (
              <div className="space-y-2 pt-1">
                <KeyField label="OpenAI API Key" placeholder="sk-..." value={cfg.ttsOpenAIKey} onChange={(v) => update({ ttsOpenAIKey: v })} />
                <div>
                  <p className="text-xs text-[var(--color-text-muted)] mb-1.5">音色</p>
                  <div className="flex flex-wrap gap-2">
                    {TTS_VOICES.map((v) => (
                      <motion.button key={v} whileTap={{ scale: 0.92 }}
                        onClick={() => update({ ttsOpenAIVoice: v })}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all"
                        style={{
                          backgroundColor: cfg.ttsOpenAIVoice === v ? "var(--color-primary)" : "var(--color-accent)",
                          borderColor: cfg.ttsOpenAIVoice === v ? "var(--color-primary)" : "var(--color-border)",
                          color: cfg.ttsOpenAIVoice === v ? "white" : "var(--color-text-secondary)",
                        }}>
                        {v}
                      </motion.button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </Section>

          <div className="bg-amber-50 rounded-2xl px-4 py-3 border border-amber-200/60">
            <p className="text-xs text-amber-700 leading-relaxed">
              自定义 API Key 仅存储在你的设备本地（localStorage），不会上传到服务器。切换设置后即时生效，无需重启。
            </p>
          </div>
        </div>

        {/* Save button */}
        <div className="px-5 pt-3 pb-2 flex-shrink-0 border-t border-[var(--color-border)]/30 bg-white/60">
          <motion.button whileTap={{ scale: 0.97 }} onClick={handleSave}
            className="w-full py-3 rounded-2xl bg-[var(--color-primary)] text-white font-semibold text-sm flex items-center justify-center gap-2">
            {saved ? <><Check className="w-4 h-4" /> 已保存</> : "保存设置"}
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
}
