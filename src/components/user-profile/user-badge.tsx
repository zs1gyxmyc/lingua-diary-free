"use client";

import { useRef, useState, useEffect } from "react";
import { LogOut, UserRound, X } from "lucide-react";
import { useAuthStore } from "@/stores/useAuthStore";
import { useRouter } from "next/navigation";

export function UserBadge() {
  const { user, isLoaded } = useAuthStore();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  if (!isLoaded) {
    return (
      <div className="flex h-9 items-center rounded-full border border-border bg-background px-3 shadow-sm">
        <div className="size-4 animate-spin rounded-full border-2 border-muted border-t-muted-foreground" />
      </div>
    );
  }

  if (!user) {
    return (
      <button
        onClick={() => router.push("/login")}
        className="flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5 text-sm font-medium shadow-sm transition-shadow hover:shadow-md"
      >
        <UserRound className="h-4 w-4 text-muted-foreground" />
        登录
      </button>
    );
  }

  const displayName = user.name ?? user.email.split("@")[0];
  const email = user.email;

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    useAuthStore.getState().setUser(null);
    router.push("/login");
    setOpen(false);
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-full border border-border bg-background px-2.5 py-1.5 text-sm shadow-sm transition-shadow hover:shadow-md"
      >
        <div
          className="flex items-center justify-center rounded-full bg-primary/10 text-primary font-semibold"
          style={{ width: 24, height: 24, fontSize: 10 }}
        >
          {displayName[0].toUpperCase()}
        </div>
        <span className="max-w-[120px] truncate font-medium text-foreground">{displayName}</span>
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-xl border border-border bg-background shadow-lg">
          <div className="flex items-start justify-between gap-3 px-4 py-4">
            <div className="flex items-center gap-3">
              <div
                className="flex items-center justify-center rounded-full bg-primary/10 text-primary font-semibold"
                style={{ width: 40, height: 40, fontSize: 16 }}
              >
                {displayName[0].toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{displayName}</p>
                <p className="truncate text-xs text-muted-foreground">{email}</p>
              </div>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="mt-0.5 shrink-0 rounded-md p-0.5 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="border-t border-border px-4 py-2">
            <button
              onClick={handleSignOut}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <LogOut className="h-3.5 w-3.5" />
              退出登录
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
