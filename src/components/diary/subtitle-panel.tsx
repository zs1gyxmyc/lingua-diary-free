"use client";
import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Eye, EyeOff, BookmarkPlus, X, Check, Loader2, Repeat2, Plus, Minus } from "lucide-react";
import { splitChunks } from "@/lib/tts";
import { tokenizeText, isWordToken } from "@/lib/tokenize";
import { saveWord } from "@/lib/api";
import { request } from "@/lib/api/request";
import { toast } from "sonner";

export interface SubtitleItem {
  langCode: string;
  langName: string;
  translatedText: string;
}

interface WordInfo {
  pronunciation?: string;
  meaning?: string;
  partOfSpeech?: string;
}

interface HighlightedWord {
  itemIdx: number;
  sentenceIdx: number;
  tokenIdx: number;
  word: string;
  langCode: string;
  langName: string;
}

interface Props {
  items: SubtitleItem[];
  currentItemIdx: number;
  currentSentenceIdx: number;
  playing: boolean;
  rate: number;
  // Blind mode — controlled externally by PodcastPlayer
  blindMode: boolean;
  onBlindModeChange: (v: boolean) => void;
  blindRepeat: number;
  onBlindRepeatChange: (v: number) => void;
  // "hidden" = currently in blind repeat pass, "reveal" = reveal pass, "done" = fully shown
  sentencePhase: "hidden" | "reveal" | "done";
  loopRound: number;
  revealedKeys: Set<string>; // managed by PodcastPlayer — which sentences have been fully played
  onClose: () => void;
  onPremiumRequired?: () => void;
}

function wordKey(w: HighlightedWord) {
  return `${w.itemIdx}-${w.sentenceIdx}-${w.tokenIdx}`;
}

export function SubtitlePanel({
  items, currentItemIdx, currentSentenceIdx, playing, rate,
  blindMode, onBlindModeChange, blindRepeat, onBlindRepeatChange,
  sentencePhase, loopRound, revealedKeys, onClose, onPremiumRequired,
}: Props) {
  const [highlighted, setHighlighted] = useState<Map<string, HighlightedWord>>(new Map());
  const [showVocabSheet, setShowVocabSheet] = useState(false);
  const [vocabSelected, setVocabSelected] = useState<Set<string>>(new Set());
  const [savingVocab, setSavingVocab] = useState(false);
  const [lookupCache, setLookupCache] = useState<Map<string, WordInfo>>(new Map());

  const [revealedCount, setRevealedCount] = useState(0);
  const activeSentenceRef = useRef<HTMLParagraphElement | null>(null);

  const sentenceMap = useMemo(
    () => items.map((item) => splitChunks(item.translatedText)),
    [items]
  );
  const tokenMap = useMemo(
    () => sentenceMap.map((sentences, iIdx) =>
      sentences.map((sent) => tokenizeText(sent, items[iIdx].langCode))
    ),
    [sentenceMap, items]
  );

  // Auto-scroll to active sentence
  useEffect(() => {
    activeSentenceRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [currentItemIdx, currentSentenceIdx]);

  // Reveal all tokens when phase becomes "reveal"
  useEffect(() => {
    if (sentencePhase === "reveal") {
      setRevealedCount(9999);
    } else {
      setRevealedCount(0);
    }
  }, [sentencePhase, currentItemIdx, currentSentenceIdx]);

  // Offer vocab sheet when playback ends
  useEffect(() => {
    if (!playing && highlighted.size > 0) {
      setShowVocabSheet(true);
      setVocabSelected(new Set(highlighted.keys()));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  const toggleHighlight = useCallback((word: HighlightedWord) => {
    const key = wordKey(word);
    setHighlighted((prev) => {
      const next = new Map(prev);
      next.has(key) ? next.delete(key) : next.set(key, word);
      return next;
    });
  }, []);

  const lookupWord = useCallback(async (word: string, langCode: string, langName: string) => {
    const cacheKey = `${langCode}:${word}`;
    if (lookupCache.has(cacheKey)) return;
    try {
      const res = await request("/api/word-lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ word, langCode, langName, sentence: "" }),
      });
      if (res.ok) {
        const data = await res.json();
        setLookupCache((prev) => new Map(prev).set(cacheKey, data));
      }
    } catch { /* silent */ }
  }, [lookupCache]);

  const handleSaveVocab = async () => {
    setSavingVocab(true);
    const toSave = Array.from(highlighted.values()).filter((w) => vocabSelected.has(wordKey(w)));
    let saved = 0;
    for (const w of toSave) {
      const info = lookupCache.get(`${w.langCode}:${w.word}`);
      try {
        const result = await saveWord({
          word: w.word, langCode: w.langCode, langName: w.langName,
          pronunciation: info?.pronunciation ?? undefined,
          meaning: info?.meaning ?? "",
          partOfSpeech: info?.partOfSpeech ?? undefined,
        });
        if ("error" in result) {
          setSavingVocab(false); return;
        }
        saved++;
      } catch { /* skip */ }
    }
    toast.success(`已加入生词本 ${saved} 个`);
    setSavingVocab(false); setShowVocabSheet(false);
    setHighlighted(new Map()); setVocabSelected(new Set());
  };

  const highlightedList = Array.from(highlighted.values());

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }}
      transition={{ type: "spring", damping: 28, stiffness: 300 }}
      className="relative flex flex-col bg-[#0F1A14] rounded-t-3xl overflow-hidden"
      style={{ maxHeight: "52svh" }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Toolbar */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-white/10 flex-shrink-0">
        <div className="flex items-center gap-2">
          {/* Blind mode toggle */}
          <motion.button whileTap={{ scale: 0.88 }}
            onClick={() => onBlindModeChange(!blindMode)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              blindMode ? "bg-[var(--color-primary)] text-white" : "bg-white/10 text-white/50"
            }`}>
            {blindMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            盲听
          </motion.button>
          {/* Repeat count — only shown in blind mode */}
          <AnimatePresence>
            {blindMode && (
              <motion.div initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: "auto" }} exit={{ opacity: 0, width: 0 }}
                className="flex items-center gap-1 overflow-hidden">
                <Repeat2 className="w-3.5 h-3.5 text-white/40" />
                <button onClick={() => onBlindRepeatChange(Math.max(1, blindRepeat - 1))}
                  className="w-6 h-6 rounded-lg bg-white/10 flex items-center justify-center text-white/60 hover:text-white transition-colors">
                  <Minus className="w-3 h-3" />
                </button>
                <span className="text-sm font-semibold text-white w-4 text-center">{blindRepeat}</span>
                <button onClick={() => onBlindRepeatChange(Math.min(10, blindRepeat + 1))}
                  className="w-6 h-6 rounded-lg bg-white/10 flex items-center justify-center text-white/60 hover:text-white transition-colors">
                  <Plus className="w-3 h-3" />
                </button>
                <span className="text-[10px] text-white/30 ml-0.5">遍</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="flex items-center gap-2">
          {highlighted.size > 0 && (
            <motion.button whileTap={{ scale: 0.88 }}
              onClick={() => { setShowVocabSheet(true); setVocabSelected(new Set(highlighted.keys())); }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-500/80 text-white">
              <BookmarkPlus className="w-3.5 h-3.5" />{highlighted.size} 词
            </motion.button>
          )}
          <motion.button whileTap={{ scale: 0.88 }} onClick={onClose}
            className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white/50">
            <X className="w-3.5 h-3.5" />
          </motion.button>
        </div>
      </div>

      {/* Subtitle content */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6 hide-scrollbar">
        {items.map((item, itemIdx) => {
          const sentences = sentenceMap[itemIdx] ?? [];
          const isCurrentItem = itemIdx === currentItemIdx;
          return (
            <div key={itemIdx}>
              <div className="text-[10px] font-bold tracking-widest text-white/30 uppercase mb-2">{item.langName}</div>
              <div className="space-y-2">
                {sentences.map((sentence, sentIdx) => {
                  const isActiveSentence = isCurrentItem && sentIdx === currentSentenceIdx;
                  const sentKey = `${itemIdx}-${sentIdx}`;
                  const isPermanentlyRevealed = revealedKeys.has(sentKey);
                  const isPast = isCurrentItem ? sentIdx < currentSentenceIdx : itemIdx < currentItemIdx;

                  // Determine this sentence's visibility state
                  let visibility: "hidden" | "revealing" | "visible";
                  if (!blindMode) {
                    visibility = "visible";
                  } else if (isPermanentlyRevealed) {
                    // Has been fully played through — permanently visible
                    visibility = "visible";
                  } else if (isActiveSentence && sentencePhase === "reveal") {
                    visibility = "revealing";
                  } else if (isActiveSentence && sentencePhase === "done" && playing) {
                    // Active sentence just finished its reveal pass but playing continues — show it
                    visibility = "visible";
                  } else {
                    // All other cases in blind mode: hidden
                    // Covers: active sentence in "hidden" phase, active sentence "done" but not playing yet,
                    // future sentences, past sentences not yet permanently revealed
                    visibility = "hidden";
                  }

                  const tokens = tokenMap[itemIdx]?.[sentIdx] ?? [];
                  let wordTokenCount = 0;

                  return (
                    <p
                      key={sentIdx}
                      ref={isActiveSentence ? activeSentenceRef : null}
                      className={`text-[17px] leading-relaxed ${
                        !blindMode && isActiveSentence && playing
                          ? "bg-white/8 rounded-xl px-2 -mx-2 py-0.5"
                          : ""
                      }`}
                      style={{
                        opacity: visibility === "hidden" ? 0 :
                                 !blindMode && isPast ? 0.35 :
                                 !blindMode && isActiveSentence && playing ? 1 :
                                 0.75,
                      }}
                    >
                      {tokens.map((token, tokenIdx) => {
                        const isWord = isWordToken(token, item.langCode);
                        const hw: HighlightedWord = {
                          itemIdx, sentenceIdx: sentIdx, tokenIdx,
                          word: token.trim(), langCode: item.langCode, langName: item.langName,
                        };
                        const key = wordKey(hw);
                        const isHL = highlighted.has(key);

                        if (!isWord) {
                          if (visibility === "revealing") {
                            return (
                              <span key={tokenIdx} className="text-white/50"
                                style={{ opacity: wordTokenCount <= revealedCount ? 1 : 0, transition: "opacity 0.15s" }}>
                                {token}
                              </span>
                            );
                          }
                          return <span key={tokenIdx} className="text-white/50">{token}</span>;
                        }

                        const myRevealIdx = wordTokenCount++;
                        const isWordRevealed = visibility !== "revealing" || myRevealIdx < revealedCount;

                        return (
                          <span key={tokenIdx}
                            onClick={() => {
                              if (!isWordRevealed) return;
                              toggleHighlight(hw);
                              lookupWord(token.trim(), item.langCode, item.langName);
                            }}
                            style={{
                              opacity: visibility === "revealing" ? (isWordRevealed ? 1 : 0) : 1,
                              transition: "opacity 0.18s",
                            }}
                            className={`cursor-pointer rounded transition-colors duration-150 select-none ${
                              isHL
                                ? "bg-amber-400/40 text-amber-200 px-0.5"
                                : !blindMode && isActiveSentence && playing
                                  ? "text-white hover:bg-white/20 active:bg-white/30"
                                  : "text-white/80 hover:text-white hover:bg-white/10"
                            }`}
                          >
                            {token}
                          </span>
                        );
                      })}
                    </p>
                  );
                })}
              </div>
            </div>
          );
        })}
        <div className="h-4" />
      </div>

      {/* Vocab confirmation sheet */}
      <AnimatePresence>
        {showVocabSheet && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/75 flex items-end z-10"
            onClick={(e) => { if (e.target === e.currentTarget) setShowVocabSheet(false); }}>
            <motion.div
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 300 }}
              className="w-full bg-[#1A2E1E] rounded-t-3xl p-5 space-y-4"
              onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-white text-sm">高亮词 · 加入生词本</h3>
                <div className="flex items-center gap-3">
                  <button onClick={() => setVocabSelected(new Set(highlighted.keys()))}
                    className="text-xs text-white/50 hover:text-white/80">全选</button>
                  <button onClick={() => setVocabSelected(new Set())}
                    className="text-xs text-white/50 hover:text-white/80">取消全选</button>
                  <motion.button whileTap={{ scale: 0.88 }} onClick={() => setShowVocabSheet(false)}
                    className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white/50">
                    <X className="w-3.5 h-3.5" />
                  </motion.button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto">
                {highlightedList.map((w) => {
                  const key = wordKey(w);
                  const selected = vocabSelected.has(key);
                  const info = lookupCache.get(`${w.langCode}:${w.word}`);
                  return (
                    <motion.button key={key} whileTap={{ scale: 0.93 }}
                      onClick={() => setVocabSelected((prev) => {
                        const next = new Set(prev); selected ? next.delete(key) : next.add(key); return next;
                      })}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-2xl text-sm border-2 transition-all ${
                        selected ? "border-amber-400 bg-amber-400/20 text-amber-200" : "border-white/15 bg-white/5 text-white/40"
                      }`}>
                      {selected && <Check className="w-3 h-3" />}
                      <span className="font-medium">{w.word}</span>
                      {info?.meaning && <span className="text-[10px] opacity-60 max-w-[80px] truncate">{info.meaning}</span>}
                    </motion.button>
                  );
                })}
              </div>
              <motion.button whileTap={{ scale: 0.97 }} onClick={handleSaveVocab}
                disabled={vocabSelected.size === 0 || savingVocab}
                className="w-full py-3 rounded-2xl bg-amber-500 text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50">
                {savingVocab
                  ? <><Loader2 className="w-4 h-4 animate-spin" />保存中…</>
                  : <><BookmarkPlus className="w-4 h-4" />加入生词本（{vocabSelected.size} 个）</>}
              </motion.button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
