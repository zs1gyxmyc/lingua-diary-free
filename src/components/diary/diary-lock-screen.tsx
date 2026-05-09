"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import { Lock, Eye, EyeOff, X } from "lucide-react";

const LOCK_PASSWORD_KEY = "lingua_edit_log_password"; // reuse same password

export function getLockPassword(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(LOCK_PASSWORD_KEY) ?? "";
}

interface Props {
  title?: string;
  subtitle?: string;
  onUnlock: () => void;
  onClose?: () => void;
}

export function DiaryLockScreen({ title = "日记已上锁", subtitle = "输入密码查看内容", onUnlock, onClose }: Props) {
  const [pin, setPin] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState(false);
  const savedPw = getLockPassword();

  const handle = () => {
    if (!savedPw) { onUnlock(); return; } // no password set = auto unlock
    if (pin === savedPw) { onUnlock(); }
    else { setError(true); setPin(""); }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[50svh] px-8 gap-6">
      {onClose && (
        <motion.button whileTap={{ scale: 0.9 }} onClick={onClose}
          className="self-end w-8 h-8 flex items-center justify-center rounded-full bg-[var(--color-accent)]">
          <X className="w-4 h-4 text-[var(--color-text-muted)]" />
        </motion.button>
      )}
      <div className="w-16 h-16 rounded-2xl bg-[var(--color-primary)]/10 flex items-center justify-center">
        <Lock className="w-7 h-7 text-[var(--color-primary)]" />
      </div>
      <div className="text-center">
        <p className="font-[family:var(--font-heading)] font-semibold text-[var(--color-text-primary)] text-lg">{title}</p>
        <p className="text-sm text-[var(--color-text-muted)] mt-1">
          {!savedPw ? "尚未设置密码，请前往设置页配置" : subtitle}
        </p>
      </div>
      <div className="w-full max-w-xs space-y-3">
        <div className={`flex items-center gap-2 border-2 rounded-2xl px-4 py-3 transition-colors ${error ? "border-red-400 bg-red-50" : "border-[var(--color-border)] focus-within:border-[var(--color-primary)]"}`}>
          <Lock className="w-4 h-4 text-[var(--color-text-muted)] flex-shrink-0" />
          <input
            type={show ? "text" : "password"}
            value={pin}
            onChange={(e) => { setPin(e.target.value); setError(false); }}
            onKeyDown={(e) => e.key === "Enter" && handle()}
            placeholder="输入密码"
            autoFocus={!!savedPw}
            disabled={!savedPw}
            className="flex-1 outline-none bg-transparent text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] text-sm"
          />
          <button type="button" onClick={() => setShow(!show)} className="text-[var(--color-text-muted)]">
            {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
        {error && <p className="text-xs text-red-500 ml-1">密码错误，请重试</p>}
        <motion.button whileTap={{ scale: 0.96 }} onClick={handle} disabled={!savedPw}
          className="w-full py-3 bg-[var(--color-primary)] text-white rounded-2xl font-semibold text-sm disabled:opacity-40">
          解锁
        </motion.button>
      </div>
    </div>
  );
}
