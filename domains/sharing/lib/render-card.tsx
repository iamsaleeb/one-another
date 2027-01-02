import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cacheLife } from "next/cache";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import type { Tone } from "@/lib/tones";
import type { ShareCard } from "./card";
import { IMAGE_SIZE } from "./image-size";
import { loadPhoto } from "./photo";
import { TAGLINE } from "./preview";
import { withoutUndrawableSigns } from "./signs";

// The renderer reads neither the variables of app/globals.css nor oklch, so
// these repeat its tones, and its destructive colour for "Cancelled".
const BRAND = { background: "#e7f1f0", text: "#0f766e" };
const TONE_COLOURS: Record<Tone, typeof BRAND> = {
  violet: { background: "#ede9fe", text: "#6d28d9" },
  blue: { background: "#dbeafe", text: "#1d4ed8" },
  pink: { background: "#fce7f3", text: "#be185d" },
  orange: { background: "#ffedd5", text: "#c2410c" },
  gold: { background: "#fef9c3", text: "#854d0e" },
  teal: { background: "#ccfbf1", text: "#0f766e" },
};
const CANCELLED = "#b91c1c";

// A card whose words can be drawn: null ones are left out.
type DrawnCard = Omit<ShareCard, "title"> & { title: string | null };

const DEFAULT_CARD: ShareCard = {
  title: "1Another",
  subtitle: TAGLINE,
  photoUrl: null,
  tone: null,
  cancelled: false,
};

const LONG_TITLE = 40;

// Scripts the renderer draws right. It throws on Arabic, and draws Hebrew
// backwards. The preview's own text still has whatever is left out here.
const NOT_DRAWABLE =
  /[^\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Common}\p{Script=Inherited}]+/gu;
// All but Latin letters and plain signs: emoji, and letters our font may lack,
// are fetched from outside.
const NEEDS_FETCHING =
  /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]+|[\p{Extended_Pictographic}\p{Regional_Indicator}\u200d\ufe0f]+/gu;

// `text` without what `unwanted` matches, such as the English half of a name in
// two languages. Null when no letters would be left.
function without(unwanted: RegExp, text: string | null): string | null {
  const kept = text?.replace(unwanted, " ");
  if (!text || kept === undefined || kept === text) return text;
  if (!/\p{L}/u.test(kept)) return null;
  // Without the brackets or dash that set the other part off.
  return kept
    .replace(/\(\s*\)|\[\s*\]/g, " ")
    .replace(/^[\s\p{P}]+|[\s\p{P}]+$/gu, "")
    .replace(/\s+/g, " ");
}

const KEPT_SECONDS = 5 * 60;

// Chat apps don't wait long for an image.
const DRAW_MS = 3000;

async function inTime<T>(work: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`Took over ${DRAW_MS} ms`)),
      DRAW_MS
    );
  });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}

// The same file every time, so read once.
const font = readFile(join(process.cwd(), "assets/fonts/Geist-Bold.ttf"));

// The image of a link preview. With no card, the app's own.
export async function renderCard(card: ShareCard | null): Promise<Response> {
  const jpeg = await drawCard(card ?? DEFAULT_CARD, card !== null);
  return new Response(jpeg, {
    headers: {
      "Content-Type": "image/jpeg",
      // Short, so that an edit or a removal soon shows.
      "Cache-Control": `public, max-age=${KEPT_SECONDS}, s-maxage=${KEPT_SECONDS}`,
    },
  });
}

// Anyone can ask for an image, and a new query string gets past the CDN. So a
// drawn one is kept, for all servers, by what it shows: an edit draws anew.
async function drawCard(
  shown: ShareCard,
  hasBrand: boolean
): Promise<Uint8Array<ArrayBuffer>> {
  "use cache: remote";
  // Not for long, as a photo or an emoji may have failed to load.
  cacheLife({ stale: KEPT_SECONDS, revalidate: KEPT_SECONDS, expire: 3600 });

  const [photo, title, subtitle] = await Promise.all([
    loadPhoto(shown.photoUrl),
    withoutUndrawableSigns(shown.title),
    withoutUndrawableSigns(shown.subtitle),
  ]);
  const draw = async (words: Pick<DrawnCard, "title" | "subtitle">) => {
    const image = new ImageResponse(
      <CardImage
        card={{ ...shown, ...words }}
        photo={photo}
        hasBrand={hasBrand}
      />,
      {
        ...IMAGE_SIZE,
        fonts: [{ name: "Geist", data: await font, weight: 700 }],
      }
    );
    return inTime(image.arrayBuffer());
  };
  const drawWithout = (unwanted: RegExp) =>
    draw({
      title: without(unwanted, title),
      subtitle: without(unwanted, subtitle),
    });
  const report = (err: unknown) =>
    console.error("Failed to draw a link preview image:", err);

  const png = await drawWithout(NOT_DRAWABLE)
    .catch((err: unknown) => {
      report(err);
      return drawWithout(NEEDS_FETCHING);
    })
    .catch((err: unknown) => {
      report(err);
      return draw({ title: null, subtitle: null });
    });
  // A photo as PNG is over 1 MB, which some apps won't show.
  return new Uint8Array(await sharp(png).jpeg({ quality: 80 }).toBuffer());
}

function CardImage({
  card,
  photo,
  hasBrand,
}: {
  card: DrawnCard;
  photo: Buffer | null;
  hasBrand: boolean;
}) {
  const colours = card.tone ? TONE_COLOURS[card.tone] : BRAND;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 64,
        fontFamily: "Geist",
        color: photo ? "#ffffff" : colours.text,
        background: colours.background,
      }}
    >
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element -- drawn into an image, not a page
        <img
          alt=""
          src={`data:image/jpeg;base64,${photo.toString("base64")}`}
          {...IMAGE_SIZE}
          style={{ position: "absolute", top: 0, left: 0 }}
        />
      )}
      {photo && (
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            ...IMAGE_SIZE,
            // Dark enough for white words on a white photo, from where three
            // lines of title begin.
            background:
              "linear-gradient(to bottom, rgba(0,0,0,0.1) 0%, rgba(0,0,0,0.55) 33%, rgba(0,0,0,0.85) 100%)",
          }}
        />
      )}
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        {hasBrand ? (
          <Pill background="#ffffff" color={BRAND.text}>
            1Another
          </Pill>
        ) : (
          <div />
        )}
        {card.cancelled && (
          <Pill background={CANCELLED} color="#ffffff">
            Cancelled
          </Pill>
        )}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {card.title && (
          <div
            style={{
              display: "block",
              lineClamp: 3,
              // Also breaks a word too long for a line.
              wordBreak: "break-word",
              fontSize: card.title.length > LONG_TITLE ? 64 : 88,
              lineHeight: 1.1,
              letterSpacing: "-0.02em",
            }}
          >
            {card.title}
          </div>
        )}
        {card.subtitle && (
          <div style={{ display: "block", lineClamp: 2, fontSize: 38 }}>
            {card.subtitle}
          </div>
        )}
      </div>
    </div>
  );
}

function Pill({
  children,
  background,
  color,
}: {
  children: string;
  background: string;
  color: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        padding: "12px 28px",
        borderRadius: 999,
        fontSize: 34,
        background,
        color,
      }}
    >
      {children}
    </div>
  );
}
