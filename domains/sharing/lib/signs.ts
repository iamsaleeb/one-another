// The renderer's own emoji set, which it fetches from as it draws.
export const EMOJI_URL =
  "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/";
const TIMEOUT_MS = 3000;

// Arrows and symbols that are neither emoji, nor in our font, nor in the one the
// renderer falls back to. It draws these as boxes.
const NO_GLYPH =
  /(?!\p{Emoji}|[←-↙↝↩↪↰↱↳-↵⇤⇥⇧∂∆∏∑−√∞∫∶≈≠≤≥①-⑨⓪⓿▲△▶▷▼▽◀◁◊○◌●❶-❾♩-♬])[\u2190-\u2bff]\ufe0f?/gu;
const HYPHENS = /[\u2010\u2011]/g;
const EMOJI =
  /(?=\p{Emoji})(?:\p{Extended_Pictographic}|\p{Regional_Indicator})/u;

// `text` without the signs that would come out as a box or a gap. Null when
// nothing would be left.
export async function withoutUndrawableSigns(
  text: string | null
): Promise<string | null> {
  if (!text) return null;
  const plain = text.replace(HYPHENS, "-").replace(NO_GLYPH, " ");
  // Whole emoji: one may be several characters.
  const parts = Array.from(
    new Intl.Segmenter().segment(plain),
    ({ segment }) => segment
  );
  const emoji = [...new Set(parts.filter((part) => EMOJI.test(part)))];
  const exist = await Promise.all(emoji.map(canFetch));
  const missing = new Set(emoji.filter((_, i) => !exist[i]));
  const kept = parts.map((part) => (missing.has(part) ? " " : part)).join("");
  if (kept === text) return text;
  return kept.replace(/\s+/g, " ").trim() || null;
}

async function canFetch(emoji: string): Promise<boolean> {
  // Named as the renderer names them.
  const name = Array.from(
    emoji.includes("\u200d") ? emoji : emoji.replace(/\ufe0f/g, ""),
    (char) => char.codePointAt(0)?.toString(16)
  ).join("-");
  try {
    const { ok } = await fetch(`${EMOJI_URL}${name}.svg`, {
      method: "HEAD",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return ok;
  } catch {
    return false;
  }
}
