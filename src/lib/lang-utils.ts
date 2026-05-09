const LANG_COLOR_VARS: Record<string, string> = {
  en: "--lang-en",
  ja: "--lang-ja",
  ko: "--lang-ko",
  es: "--lang-es",
  fr: "--lang-fr",
  de: "--lang-de",
  it: "--lang-it",
  pt: "--lang-pt",
  ru: "--lang-ru",
  ar: "--lang-ar",
  th: "--lang-th",
};

const LANG_LABELS: Record<string, string> = {
  en: "EN",
  ja: "JP",
  ko: "KR",
  es: "ES",
  fr: "FR",
  de: "DE",
  it: "IT",
  pt: "PT",
  ru: "RU",
  ar: "AR",
  th: "TH",
  zh: "ZH",
};

export function langColorVar(langCode: string): string {
  const varName = LANG_COLOR_VARS[langCode] ?? "--lang-default";
  return `var(${varName})`;
}

export function langLabel(langCode: string): string {
  return (LANG_LABELS[langCode] ?? langCode ?? "??").toUpperCase();
}

/**
 * Convert a base color (can be hex or var(--x)) into a translucent background.
 * Uses color-mix so it works with CSS variables.
 */
export function colorMixTransparent(color: string, percent: number): string {
  const p = Math.max(0, Math.min(100, percent));
  return `color-mix(in srgb, ${color} ${p}%, transparent)`;
}
