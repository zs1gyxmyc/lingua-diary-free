/**
 * In-memory store for the most recent translate result.
 * This avoids URL length limits and sessionStorage failures on mobile.
 * Lives at module scope so it persists across client-side route changes
 * within the same session.
 */

import type { TranslateResult } from "@/lib/api/diaries";

let _pendingResult: TranslateResult | null = null;

export function setPendingResult(result: TranslateResult) {
  _pendingResult = result;
}

export function consumePendingResult(diaryId: number): TranslateResult | null {
  if (_pendingResult && _pendingResult.diary.id === diaryId) {
    const result = _pendingResult;
    _pendingResult = null; // consume once
    return result;
  }
  return null;
}
