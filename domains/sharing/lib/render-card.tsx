import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import type { Tone } from "@/lib/tones";
import type { ShareCard } from "./card";
import { IMAGE_SIZE } from "./image-size";
import { loadPhoto } from "./photo";
import { TAGLINE } from "./preview";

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

// Letters the font has, and what belongs to no script, such as digits, signs
// and emoji. The renderer throws on Arabic and draws boxes for other scripts;
// the preview's own text still has those names.
const DRAWABLE = /^[\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]*$/u;
const drawable = (text: string | null) =>
  text !== null && DRAWABLE.test(text) ? text : null;

// The same file every time, so read once.
const font = readFile(join(process.cwd(), "assets/fonts/Geist-Bold.ttf"));

// The image of a link preview, for an opengraph-image route. With no card, the
// app's own.
export async function renderCard(card: ShareCard | null): Promise<Response> {
  const shown = card ?? DEFAULT_CARD;
  const photo = await loadPhoto(shown.photoUrl);
  const draw = async (words: Pick<DrawnCard, "title" | "subtitle">) =>
    new ImageResponse(
      <CardImage
        card={{ ...shown, ...words }}
        photo={photo}
        hasBrand={card !== null}
      />,
      {
        ...IMAGE_SIZE,
        fonts: [{ name: "Geist", data: await font, weight: 700 }],
      }
    ).arrayBuffer();

  const png = await draw({
    title: drawable(shown.title),
    subtitle: drawable(shown.subtitle),
  }).catch((err: unknown) => {
    console.error("Failed to draw a link preview image:", err);
    return draw({ title: null, subtitle: null });
  });
  // A photo as PNG is over 1 MB, which some apps won't show.
  const jpeg = await sharp(png).jpeg({ quality: 80 }).toBuffer();
  return new Response(new Uint8Array(jpeg), {
    headers: {
      "Content-Type": "image/jpeg",
      // Short, so that an edit or a removal soon shows.
      "Cache-Control": "public, max-age=300, s-maxage=300",
    },
  });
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
            background:
              "linear-gradient(to bottom, rgba(0,0,0,0) 30%, rgba(0,0,0,0.8) 100%)",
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
