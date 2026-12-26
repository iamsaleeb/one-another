// The accents a thing can take on, such as an Event's Category. Each is a
// class defined in app/globals.css: put it on an element, and `text-tone-foreground` and
// `bg-tone` on it and inside it use that accent. Without one, they use
// the brand's.
export const TONES = {
  violet: "tone-violet",
  blue: "tone-blue",
  pink: "tone-pink",
  orange: "tone-orange",
  gold: "tone-gold",
  teal: "tone-teal",
} as const;

export type Tone = keyof typeof TONES;

export function toneClass(tone: Tone | undefined): string | undefined {
  return tone && TONES[tone];
}
