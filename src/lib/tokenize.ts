/**
 * Split text into clickable word tokens based on language.
 * Returns an array of token strings preserving whitespace/punctuation as separate tokens.
 */

// Japanese particles and common grammatical suffixes used as word-group boundaries
const JA_PARTICLES = ["は","が","を","に","で","と","も","の","や","か","ね","よ","わ","け","な","し","て","で","ば","ら","より","から","まで","へ","って","じゃ","けど","けれど","ので","から","のに","ながら","たり","だり","だけ","しか","ほど","くらい","ぐらい","など","なんか","さえ","でも","でさえ","には","では","とは","とも","からも","にも","へも","をも"];

function tokenizeJapanese(text: string): string[] {
  const tokens: string[] = [];
  let buf = "";

  const chars = Array.from(text);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];

    // Check if current position matches a particle
    let matched = "";
    for (const p of JA_PARTICLES) {
      const slice = chars.slice(i, i + p.length).join("");
      if (slice === p && p.length > matched.length) matched = p;
    }

    if (matched) {
      // Flush buffer as a word token
      if (buf.trim()) tokens.push(buf);
      // Add particle attached to buffer (keep particle with preceding word for natural reading)
      tokens.push(matched);
      buf = "";
      i += matched.length - 1; // skip matched chars
    } else if (/[\s\n]/.test(ch)) {
      if (buf.trim()) tokens.push(buf);
      tokens.push(ch);
      buf = "";
    } else if (/[。！？、，；：…—\-]/.test(ch)) {
      if (buf) tokens.push(buf);
      tokens.push(ch);
      buf = "";
    } else {
      buf += ch;
    }
  }
  if (buf) tokens.push(buf);
  return tokens.filter((t) => t.length > 0);
}

export function tokenizeText(text: string, langCode: string): string[] {
  if (langCode === "ja") {
    return tokenizeJapanese(text);
  }

  // Korean and all space-delimited languages: split on whitespace boundaries
  // Korean naturally uses spaces between words (어절), so this gives word-level tokens
  if (["ko", "en", "fr", "de", "es", "it", "pt", "ru", "ar", "th"].includes(langCode)) {
    const tokens: string[] = [];
    const regex = /(\S+|\s+)/g;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) tokens.push(m[1]);
    return tokens;
  }

  // Chinese: split into characters (no reliable client-side word segmentation)
  return Array.from(text);
}

/** Returns true if a token is a meaningful "word" (non-whitespace, non-pure-punctuation) */
export function isWordToken(token: string, langCode: string): boolean {
  if (/^\s+$/.test(token)) return false;
  // Pure punctuation
  if (/^[。！？、，；：""''「」【】…—\-·\s\.!?,;:'"()\[\]{}]+$/.test(token)) return false;
  return true;
}
