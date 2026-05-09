"use client";
import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuthStore } from "@/stores/useAuthStore";
import {
  getLanguages,
  addLanguage,
  removeLanguage,
  type UserLanguage,
} from "@/lib/api";
import { Plus, Trash2, Check, Globe, Lock, Eye, EyeOff, Gauge, ChevronLeft, ChevronDown, Cpu, Crown, X, UserCircle, LogOut } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { APIConfigPanel } from "@/components/settings/api-config-panel";
import { usePremium } from "@/lib/hooks/usePremium";

const EDIT_LOG_PASSWORD_KEY = "lingua_edit_log_password";
const DEFAULT_RATE_KEY = "lingua_default_tts_rate";
const RATES = [0.75, 1.0, 1.25, 1.5, 2.0];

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

const LANG_HINTS: Record<string, string> = {
  en: "固定表达与句型",
  ja: "自动标注假名读音",
  ko: "敬语结构与语序",
  es: "动词变位精讲",
  fr: "连音与发音技巧",
  de: "格变化与句子结构",
  it: "音调与词汇搭配",
  pt: "葡萄牙语与巴西葡语",
  ru: "格与动词体",
  ar: "词根与词缀",
  th: "声调与文字",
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

export default function SettingsPage() {
  const { user, isLoaded } = useAuthStore();
  const router = useRouter();
  const loading = !isLoaded;
  const [languages, setLanguages] = useState<UserLanguage[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [showLangPanel, setShowLangPanel] = useState(false);
  const [showAPIConfig, setShowAPIConfig] = useState(false);
  const [showAccount, setShowAccount] = useState(false);

  const { isPremium } = usePremium();
  const [customCode, setCustomCode] = useState("");
  const [customName, setCustomName] = useState("");
  const [editLogPassword, setEditLogPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPwFields, setShowPwFields] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [defaultRate, setDefaultRate] = useState(1.0);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setEditLogPassword(localStorage.getItem(EDIT_LOG_PASSWORD_KEY) ?? "");
      setDefaultRate(parseFloat(localStorage.getItem(DEFAULT_RATE_KEY) ?? "1"));
    }
  }, []);

  useEffect(() => {
    if (user) {
      getLanguages()
        .then(setLanguages)
        .catch(() => toast.error("加载语种失败"))
        .finally(() => setDataLoading(false));
    } else if (!loading) {
      setDataLoading(false);
    }
  }, [user, loading]);

  const handleToggle = async (langCode: string, langName: string) => {
    const isActive = !!languages.find((l) => l.langCode === langCode);
    if (isActive) {
      if (languages.length <= 1) {
        toast.error("至少保留一种语言");
        return;
      }
      try {
        await removeLanguage(langCode);
        const updated = await getLanguages();
        setLanguages(updated);
      } catch {
        toast.error("操作失败");
      }
    } else {
      try {
        await addLanguage(langCode, langName);
        const updated = await getLanguages();
        setLanguages(updated);
        toast.success(`已添加 ${langName}`);
      } catch {
        toast.error("添加失败");
      }
    }
  };

  const handleSavePassword = () => {
    if (!newPassword.trim()) { toast.error("密码不能为空"); return; }
    if (newPassword !== confirmPassword) { toast.error("两次输入不一致"); return; }
    if (newPassword.length < 4) { toast.error("密码至少 4 位"); return; }
    localStorage.setItem(EDIT_LOG_PASSWORD_KEY, newPassword);
    setEditLogPassword(newPassword);
    setNewPassword(""); setConfirmPassword(""); setShowPwFields(false);
    toast.success("密码已设置");
  };

  const handleAddCustom = async () => {
    if (!customCode.trim() || !customName.trim()) {
      toast.error("请填写语言代码和名称");
      return;
    }
    try {
      await addLanguage(customCode.trim().toLowerCase(), customName.trim());
      const updated = await getLanguages();
      setLanguages(updated);
      setCustomCode("");
      setCustomName("");
      toast.success(`已添加 ${customName.trim()}`);
    } catch {
      toast.error("添加失败");
    }
  };

  if (loading || dataLoading) {
    return (
      <div className="min-h-svh bg-[var(--color-accent)] px-5 pt-4">
        <div className="h-7 w-36 bg-white/60 rounded-xl animate-pulse mb-6" />
        <div className="space-y-2">
          {[1,2,3,4].map((i)=><div key={i} className="h-16 bg-white/60 rounded-2xl animate-pulse"/>)}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-svh bg-[var(--color-accent)] flex flex-col items-center justify-center gap-5 px-5">
        <div className="w-16 h-16 rounded-3xl bg-[var(--color-primary)]/10 flex items-center justify-center">
          <Globe className="w-8 h-8 text-[var(--color-primary)]" />
        </div>
        <div className="text-center">
          <div className="font-[family:var(--font-heading)] text-xl font-semibold text-[var(--color-text-primary)] mb-2">设置</div>
          <p className="text-sm text-[var(--color-text-muted)]">登录后自定义你的目标学习语种</p>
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
    <>
      <div className="min-h-svh bg-[var(--color-accent)] flex flex-col">
        <div className="flex-shrink-0" style={{ height: "env(safe-area-inset-top)" }} />
        {/* Header with inline back */}
        <div className="px-5 pt-12 pb-4 border-b border-[var(--color-border)]/30 flex-shrink-0">
          <div className="flex items-center gap-2">
            <Link href="/" className="md:hidden flex-shrink-0">
              <motion.div whileTap={{ scale: 0.9 }}
                className="flex items-center gap-0.5 text-[var(--color-primary)] font-semibold text-sm h-9 pr-2">
                <ChevronLeft className="w-5 h-5"/><span className="text-xs">返回</span>
              </motion.div>
            </Link>
            <h1 className="font-[family:var(--font-heading)] font-semibold text-xl text-[var(--color-text-primary)] flex-1">设置</h1>
          </div>
        </div>

        <div className="flex-1 px-5 py-5 overflow-y-auto hide-scrollbar space-y-4 pb-8">

          {/* Account */}
          <div className="bg-white/80 rounded-[22px] shadow-sm border border-[var(--color-border)]/40 overflow-hidden">
            <button onClick={() => setShowAccount(true)} className="w-full flex items-center justify-between px-4 py-4">
              <div className="flex items-center gap-3">
                {user?.imageUrl ? (
                  <img src={user.imageUrl} alt="avatar"
                    className="w-9 h-9 rounded-xl object-cover" />
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-[var(--color-primary)]/10 flex items-center justify-center">
                    <UserCircle className="w-5 h-5 text-[var(--color-primary)]" />
                  </div>
                )}
                <div className="text-left">
                  <p className="font-semibold text-[var(--color-text-primary)] text-sm">
                    {user?.fullName ?? user?.firstName ?? user?.emailAddresses?.[0]?.emailAddress ?? "账户"}
                  </p>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                    {user?.emailAddresses?.[0]?.emailAddress ?? "点击查看账户信息"}
                  </p>
                </div>
              </div>
              <ChevronDown className="w-4 h-4 text-[var(--color-text-muted)] -rotate-90" />
            </button>
          </div>

          {/* Language trigger */}
          <div className="bg-white/80 rounded-[22px] shadow-sm border border-[var(--color-border)]/40 overflow-hidden">
            <button onClick={()=>setShowLangPanel(true)} className="w-full flex items-center justify-between px-4 py-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[var(--color-primary)]/10 flex items-center justify-center">
                  <Globe className="w-4 h-4 text-[var(--color-primary)]"/>
                </div>
                <div className="text-left">
                  <p className="font-semibold text-[var(--color-text-primary)] text-sm">目标语种</p>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                    {languages.length>0 ? `已启用 ${languages.length} 种：${languages.map(l=>l.langName).join("、")}` : "点击添加目标语言"}
                  </p>
                </div>
              </div>
              <ChevronDown className="w-4 h-4 text-[var(--color-text-muted)] -rotate-90"/>
            </button>
          </div>

          {/* All features are free in the self-hosted version */}
          <div className="rounded-[22px] overflow-hidden shadow-sm border border-[var(--color-border)] bg-white/80">
            <div className="flex items-center gap-3 px-4 py-4">
              <div className="w-9 h-9 rounded-xl bg-green-50 flex items-center justify-center">
                <Crown className="w-4 h-4 text-green-500" />
              </div>
              <div className="text-left">
                <p className="font-semibold text-sm text-[var(--color-text-primary)]">所有功能免费开放</p>
                <p className="text-xs mt-0.5 text-[var(--color-text-muted)]">自部署版本，无功能限制</p>
              </div>
            </div>
          </div>

          {/* API source settings */}
          <div className="bg-white/80 rounded-[22px] shadow-sm border border-[var(--color-border)]/40 overflow-hidden">
            <button onClick={() => setShowAPIConfig(true)} className="w-full flex items-center justify-between px-4 py-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[var(--color-primary)]/10 flex items-center justify-center">
                  <Cpu className="w-4 h-4 text-[var(--color-primary)]" />
                </div>
                <div className="text-left">
                  <p className="font-semibold text-[var(--color-text-primary)] text-sm">API 来源</p>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5">翻译、问答、词典、朗读的服务配置</p>
                </div>
              </div>
              <ChevronDown className="w-4 h-4 text-[var(--color-text-muted)] -rotate-90" />
            </button>
          </div>

          {/* Default TTS rate — triple-tap to open admin panel */}
          <div className="bg-white/80 rounded-[22px] overflow-hidden shadow-sm border border-[var(--color-border)]/40">
            <div className="px-4 pt-4 pb-3 border-b border-[var(--color-border)]/20">
              <div className="flex items-center gap-2">
                <Gauge className="w-4 h-4 text-[var(--color-primary)]"/>
                <span className="font-[family:var(--font-heading)] font-semibold text-[15px] text-[var(--color-text-primary)]">朗读默认倍速</span>
              </div>
            </div>
            <div className="px-4 py-3 flex gap-1.5">
              {RATES.map((r)=>(
                <motion.button key={r} whileTap={{ scale: 0.92 }}
                  onClick={()=>{ setDefaultRate(r); localStorage.setItem(DEFAULT_RATE_KEY, String(r)); }}
                  className="flex-1 py-2 rounded-2xl text-xs font-semibold border transition-all"
                  style={{
                    backgroundColor: defaultRate===r ? "var(--color-primary)" : "var(--color-accent)",
                    borderColor: defaultRate===r ? "var(--color-primary)" : "var(--color-border)",
                    color: defaultRate===r ? "white" : "var(--color-text-secondary)",
                  }}>
                  {r===1?"1x":`${r}x`}
                </motion.button>
              ))}
            </div>
          </div>

          {/* Edit log password */}
          <div className="bg-white/80 rounded-[22px] overflow-hidden shadow-sm border border-[var(--color-border)]/40">
            <div className="px-4 pt-4 pb-3 border-b border-[var(--color-border)]/20">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[var(--color-primary)]"/>
                  <span className="font-[family:var(--font-heading)] font-semibold text-[15px] text-[var(--color-text-primary)]">日记密码</span>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${editLogPassword?"bg-green-100 text-green-600":"bg-amber-100 text-amber-600"}`}>
                  {editLogPassword?"已设置":"未设置"}
                </span>
              </div>
              <p className="text-xs text-[var(--color-text-muted)] mt-1">用于日记上锁解锁，以及查看编辑记录</p>
            </div>
            <div className="px-4 py-3">
              {!showPwFields ? (
                <motion.button whileTap={{ scale: 0.96 }} onClick={()=>setShowPwFields(true)}
                  className="w-full py-2.5 rounded-xl border border-[var(--color-primary)]/40 text-[var(--color-primary)] text-sm font-medium">
                  {editLogPassword?"修改密码":"设置密码"}
                </motion.button>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 border border-[var(--color-border)] rounded-xl px-3 py-2.5 focus-within:border-[var(--color-primary)] transition-colors">
                    <input type={showNewPw?"text":"password"} value={newPassword}
                      onChange={(e)=>setNewPassword(e.target.value)}
                      placeholder="新密码（至少 4 位）"
                      className="flex-1 outline-none bg-transparent text-sm text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)]"/>
                    <button type="button" onClick={()=>setShowNewPw(!showNewPw)} className="text-[var(--color-text-muted)]">
                      {showNewPw?<EyeOff className="w-4 h-4"/>:<Eye className="w-4 h-4"/>}
                    </button>
                  </div>
                  <div className="flex items-center gap-2 border border-[var(--color-border)] rounded-xl px-3 py-2.5 focus-within:border-[var(--color-primary)] transition-colors">
                    <input type={showConfirmPw?"text":"password"} value={confirmPassword}
                      onChange={(e)=>setConfirmPassword(e.target.value)}
                      onKeyDown={(e)=>e.key==="Enter"&&handleSavePassword()}
                      placeholder="再次输入确认"
                      className="flex-1 outline-none bg-transparent text-sm text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)]"/>
                    <button type="button" onClick={()=>setShowConfirmPw(!showConfirmPw)} className="text-[var(--color-text-muted)]">
                      {showConfirmPw?<EyeOff className="w-4 h-4"/>:<Eye className="w-4 h-4"/>}
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <motion.button whileTap={{ scale: 0.95 }}
                      onClick={()=>{ setShowPwFields(false); setNewPassword(""); setConfirmPassword(""); }}
                      className="flex-1 py-2.5 rounded-xl border border-[var(--color-border)] text-[var(--color-text-secondary)] text-sm">取消</motion.button>
                    <motion.button whileTap={{ scale: 0.95 }} onClick={handleSavePassword}
                      className="flex-1 py-2.5 rounded-xl bg-[var(--color-primary)] text-white text-sm font-semibold flex items-center justify-center gap-1">
                      <Check className="w-4 h-4"/> 保存
                    </motion.button>
                  </div>
                </div>
              )}
            </div>
          </div>

        </div>
      </div>

      {/* Language panel modal */}
      <AnimatePresence>
        {showLangPanel && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center"
            onClick={(e)=>{ if(e.target===e.currentTarget) setShowLangPanel(false); }}>
            <motion.div
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 320 }}
              className="w-full max-w-lg bg-white rounded-t-3xl flex flex-col overflow-hidden"
              style={{ maxHeight: "88svh", paddingBottom: "calc(env(safe-area-inset-bottom)+8px)" }}
              onClick={(e)=>e.stopPropagation()}>
              {/* Modal header */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)]/40 flex-shrink-0">
                <div>
                  <p className="font-[family:var(--font-heading)] font-semibold text-[var(--color-text-primary)]">目标语种</p>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5">选择每次翻译时生成卡片的语种</p>
                </div>
                <motion.button whileTap={{ scale: 0.88 }} onClick={()=>setShowLangPanel(false)}
                  className="w-8 h-8 flex items-center justify-center rounded-full bg-[var(--color-accent)]">
                  <ChevronDown className="w-4 h-4 text-[var(--color-text-secondary)]"/>
                </motion.button>
              </div>

              <div className="flex-1 overflow-y-auto hide-scrollbar">
                {/* Preset langs */}
                <div className="mx-4 mt-4 bg-[var(--color-accent)]/50 rounded-2xl overflow-hidden border border-[var(--color-border)]/30">
                  {PRESET_LANGS.map((preset, idx) => {
                    const isActive = !!languages.find((l) => l.langCode === preset.langCode);
                    const color = LANG_COLORS[preset.langCode] ?? "#94A3B8";
                    const flag = LANG_FLAGS[preset.langCode] ?? "🌐";
                    const hint = LANG_HINTS[preset.langCode] ?? "";
                    return (
                      <motion.div key={preset.langCode} whileTap={{ scale: 0.99 }}
                        onClick={() => handleToggle(preset.langCode, preset.langName)}
                        className={`flex items-center justify-between px-4 py-3 cursor-pointer ${idx < PRESET_LANGS.length-1 ? "border-b border-[var(--color-border)]/20" : ""}`}>
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-full flex items-center justify-center text-base transition-all ${isActive?"shadow-sm":"grayscale opacity-50"}`}
                            style={{ backgroundColor: isActive ? `${color}20` : "white" }}>
                            {flag}
                          </div>
                          <div>
                            <div className={`font-semibold text-[14px] ${isActive?"text-[var(--color-text-primary)]":"text-[var(--color-text-muted)]"}`}>{preset.langName}</div>
                            {hint && <div className="text-[11px] text-[var(--color-text-muted)]">{hint}</div>}
                          </div>
                        </div>
                        <div className="relative w-10 h-5.5 rounded-full transition-colors flex-shrink-0"
                          style={{ backgroundColor: isActive ? color : "var(--color-border)", height:"22px", width:"40px" }}>
                          <motion.div animate={{ x: isActive ? 18 : 2 }}
                            transition={{ type:"spring", stiffness:400, damping:30 }}
                            className="absolute top-[3px] w-4 h-4 bg-white rounded-full shadow-sm"/>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>

                {/* Custom langs */}
                {languages.filter(l => !PRESET_LANGS.find(p => p.langCode === l.langCode)).length > 0 && (
                  <div className="mx-4 mt-3">
                    <p className="text-[10px] font-bold tracking-widest text-[var(--color-text-muted)] uppercase mb-2 px-1">自定义</p>
                    <div className="bg-[var(--color-accent)]/50 rounded-2xl overflow-hidden border border-[var(--color-border)]/30">
                      {languages.filter(l => !PRESET_LANGS.find(p => p.langCode === l.langCode)).map((lang, idx, arr) => (
                        <div key={lang.langCode}
                          className={`flex items-center justify-between px-4 py-3 ${idx<arr.length-1?"border-b border-[var(--color-border)]/20":""}`}>
                          <span className="font-semibold text-sm text-[var(--color-text-primary)]">{lang.langName}</span>
                          <motion.button whileTap={{ scale: 0.85 }} onClick={()=>handleToggle(lang.langCode, lang.langName)}
                            className="w-7 h-7 flex items-center justify-center rounded-full bg-[var(--color-states-error)]/10 text-[var(--color-states-error)]">
                            <Trash2 className="w-3.5 h-3.5"/>
                          </motion.button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Add custom */}
                <div className="mx-4 mt-3 mb-4">
                  <p className="text-[10px] font-bold tracking-widest text-[var(--color-text-muted)] uppercase mb-2 px-1">添加自定义语种</p>
                  <div className="flex gap-2">
                    <input value={customCode} onChange={(e)=>setCustomCode(e.target.value)}
                      placeholder="代码 vi" maxLength={5}
                      className="w-20 px-3 py-2.5 bg-white border border-[var(--color-border)] rounded-xl text-sm outline-none focus:border-[var(--color-primary)]"/>
                    <input value={customName} onChange={(e)=>setCustomName(e.target.value)}
                      placeholder="名称，如 越南语"
                      onKeyDown={(e)=>e.key==="Enter"&&handleAddCustom()}
                      className="flex-1 px-3 py-2.5 bg-white border border-[var(--color-border)] rounded-xl text-sm outline-none focus:border-[var(--color-primary)]"/>
                    <motion.button whileTap={{ scale: 0.9 }} onClick={handleAddCustom}
                      className="px-3 py-2.5 bg-[var(--color-primary)] text-white rounded-xl flex-shrink-0">
                      <Plus className="w-4 h-4"/>
                    </motion.button>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showAPIConfig && <APIConfigPanel onClose={() => setShowAPIConfig(false)} />}
      </AnimatePresence>
      <AnimatePresence>
      </AnimatePresence>

      {/* Account sheet */}
      <AnimatePresence>
        {showAccount && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center"
            onClick={(e) => { if (e.target === e.currentTarget) setShowAccount(false); }}>
            <motion.div
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 320 }}
              className="w-full max-w-lg bg-white rounded-t-3xl overflow-hidden"
              style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 16px)" }}
              onClick={(e) => e.stopPropagation()}>
              {/* Handle */}
              <div className="flex justify-center pt-3 pb-1">
                <div className="w-10 h-1 rounded-full bg-[var(--color-border)]" />
              </div>
              {/* Avatar + info */}
              <div className="flex flex-col items-center px-6 pt-4 pb-6 gap-3">
                {user?.imageUrl ? (
                  <img src={user.imageUrl} alt="avatar" className="w-16 h-16 rounded-2xl object-cover shadow-sm" />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-[var(--color-primary)]/10 flex items-center justify-center">
                    <UserCircle className="w-8 h-8 text-[var(--color-primary)]" />
                  </div>
                )}
                {(user?.fullName ?? user?.firstName) && (
                  <p className="font-[family:var(--font-heading)] font-semibold text-lg text-[var(--color-text-primary)]">
                    {user.fullName ?? user.firstName}
                  </p>
                )}
                {user?.emailAddresses?.[0]?.emailAddress && (
                  <p className="text-sm text-[var(--color-text-muted)] -mt-1">{user.emailAddresses?.[0]?.emailAddress}</p>
                )}
                <div className="w-full mt-2 space-y-2">
                  <div className="flex items-center justify-between px-4 py-3 bg-[var(--color-accent)] rounded-2xl">
                    <span className="text-sm text-[var(--color-text-secondary)]">版本</span>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[var(--color-primary)] text-white">
                      自部署版
                    </span>
                  </div>
                </div>
              </div>
              {/* Logout */}
              <div className="px-6 pb-2">
                <motion.button whileTap={{ scale: 0.97 }}
                  onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); useAuthStore.getState().setUser(null); router.push("/login"); setShowAccount(false); }}
                  className="w-full py-3.5 rounded-2xl border border-red-200 text-red-500 text-sm font-semibold flex items-center justify-center gap-2 hover:bg-red-50 transition-colors">
                  <LogOut className="w-4 h-4" />
                  退出登录
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
