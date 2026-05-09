"use client";

import { useRef, useState, useEffect } from "react";
import Image from "next/image";
import { LogOut, UserRound, X } from "lucide-react";
import { useUser, useClerk, SignInButton } from "@clerk/nextjs";

export function UserBadge() {
  const { user, isLoaded } = useUser();
  const { signOut } = useClerk();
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
      <SignInButton mode="modal">
        <button className="flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5 text-sm font-medium shadow-sm transition-shadow hover:shadow-md">
          <UserRound className="h-4 w-4 text-muted-foreground" />
          Sign in
        </button>
      </SignInButton>
    );
  }

  const displayName = user.fullName ?? user.firstName ?? user.username ?? user.emailAddresses[0]?.emailAddress ?? "—";
  const email = user.emailAddresses[0]?.emailAddress;
  const avatarUrl = user.imageUrl;

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-full border border-border bg-background px-2.5 py-1.5 text-sm shadow-sm transition-shadow hover:shadow-md"
      >
        {avatarUrl ? (
          <Image
            src={avatarUrl}
            alt={displayName}
            width={24}
            height={24}
            className="rounded-full object-cover ring-2 ring-border"
          />
        ) : (
          <div className="flex items-center justify-center rounded-full bg-primary/10 text-primary font-semibold"
            style={{ width: 24, height: 24, fontSize: 10 }}>
            {displayName[0].toUpperCase()}
          </div>
        )}
        <span className="max-w-[120px] truncate font-medium text-foreground">{displayName}</span>
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-xl border border-border bg-background shadow-lg">
          <div className="flex items-start justify-between gap-3 px-4 py-4">
            <div className="flex items-center gap-3">
              {avatarUrl ? (
                <Image src={avatarUrl} alt={displayName} width={40} height={40}
                  className="rounded-full object-cover ring-2 ring-border" />
              ) : (
                <div className="flex items-center justify-center rounded-full bg-primary/10 text-primary font-semibold"
                  style={{ width: 40, height: 40, fontSize: 16 }}>
                  {displayName[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{displayName}</p>
                {email && <p className="truncate text-xs text-muted-foreground">{email}</p>}
              </div>
            </div>
            <button onClick={() => setOpen(false)}
              className="mt-0.5 shrink-0 rounded-md p-0.5 text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="border-t border-border px-4 py-2">
            <button
              onClick={() => { signOut(); setOpen(false); }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
