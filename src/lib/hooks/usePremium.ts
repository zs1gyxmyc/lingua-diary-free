"use client";
import { request } from "@/lib/api/request";

export type MembershipTier = "free" | "monthly" | "yearly" | "permanent";

export interface PremiumStatus {
  isPremium: boolean;
  premiumExpiresAt: string | null;
  membershipTier: MembershipTier;
  langLimit: number;
  loading: boolean;
}

/**
 * In the open-source / self-hosted version, all features are available to
 * every authenticated user.  Premium is hard-coded to true so that any
 * UI that gates on `isPremium` keeps working without code changes.
 */
export function usePremium(): PremiumStatus & { refresh: () => void } {
  return {
    isPremium: true,
    premiumExpiresAt: null,
    membershipTier: "permanent",
    langLimit: Infinity,
    loading: false,
    refresh: () => {},
  };
}

export async function toggleDiaryLock(diaryId: number | "all", locked: boolean): Promise<void> {
  await request("/api/diaries/lock", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ diaryId, locked }),
  });
}

export function isPremiumError(res: Response): boolean {
  return res.status === 402;
}
