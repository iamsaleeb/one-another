import type { Metadata } from "next";
import { hostedByLabel } from "@/domains/organisers";
import { formatLocality } from "@/lib/address";
import { formatEventRange, zoneOrDefault } from "@/lib/datetime";
import { CADENCE_LABELS } from "@/lib/types/search";
import { IMAGE_SIZE } from "./image-size";

// What a chat or social app shows of a shared page. These apps keep the first
// preview they load, so an old message doesn't follow later changes.
export interface Preview {
  title: string;
  description: string;
  path: string;
}

export const TAGLINE = "Connect with your church community";

// Named in full, rather than left to Next.js's opengraph-image files: on staging
// those get the deployment's own address, which is behind a login, and not
// metadataBase. The dot in the name also keeps proxy.ts from asking chat apps to
// sign in.
const imageAt = (path: string, alt: string) => ({
  url: `${path}/preview.jpg`,
  ...IMAGE_SIZE,
  alt,
});

// For every page without a preview of its own.
export const SITE_OPEN_GRAPH = {
  siteName: "1Another",
  locale: "en_AU",
  type: "website",
  images: [imageAt("", "1Another")],
} satisfies Metadata["openGraph"];

interface Hosted {
  church: { name: string };
  organiser: { name: string } | null;
}

const hostLine = ({ church, organiser }: Hosted) =>
  `Hosted by ${hostedByLabel(church.name, organiser?.name)}`;

const titled = (title: string, cancelledAt: Date | null) =>
  cancelledAt ? `Cancelled: ${title}` : title;

const joined = (parts: Array<string | null | undefined>, separator: string) =>
  parts.filter(Boolean).join(separator);

export function eventPreview(
  event: Hosted & {
    id: string;
    title: string;
    datetime: Date | null;
    endDatetime: Date | null;
    timezone: string | null;
    location: string | null;
    cancelledAt: Date | null;
  }
): Preview {
  // The Event's own timezone: whoever reads the preview has none we know of.
  const when =
    event.datetime &&
    formatEventRange(
      event.datetime,
      event.endDatetime,
      zoneOrDefault(event.timezone)
    );
  return {
    title: titled(event.title, event.cancelledAt),
    description: joined(
      [joined([when, event.location], " · "), hostLine(event)],
      "\n"
    ),
    path: `/events/${event.id}`,
  };
}

export function seriesPreview(
  series: Hosted & {
    id: string;
    name: string;
    cadence: string;
    cancelledAt: Date | null;
  }
): Preview {
  // "Custom" would tell a reader nothing.
  const cadence =
    series.cadence === "CUSTOM" ? null : CADENCE_LABELS[series.cadence];
  return {
    title: titled(series.name, series.cancelledAt),
    description: joined([cadence, hostLine(series)], "\n"),
    path: `/series/${series.id}`,
  };
}

export function churchPreview(church: {
  id: string;
  name: string;
  address: { suburb: string | null; city: string } | null;
}): Preview {
  return {
    title: church.name,
    description: church.address ? formatLocality(church.address) : TAGLINE,
    path: `/churches/${church.id}`,
  };
}

export function organiserPreview(organiser: {
  id: string;
  name: string;
  church: { name: string };
}): Preview {
  return {
    title: organiser.name,
    description: organiser.church.name,
    path: `/organisers/${organiser.id}`,
  };
}

// For a page's generateMetadata. All of openGraph, as Next.js replaces the
// layout's rather than adding to it. The page needs a preview.jpg route.
export function previewMetadata({
  title,
  description,
  path,
}: Preview): Pick<Metadata, "openGraph" | "twitter" | "alternates"> {
  return {
    openGraph: {
      ...SITE_OPEN_GRAPH,
      title,
      description,
      url: path,
      images: [imageAt(path, title)],
    },
    twitter: { card: "summary_large_image", title, description },
    alternates: { canonical: path },
  };
}
