import { getCategory } from "@/domains/events/categories";
import {
  isPubliclyVisible,
  type RemovableEvent,
} from "@/domains/events/lib/visibility";
import { hostedByLabel } from "@/domains/organisers";
import { formatLocality } from "@/lib/address";
import type { Tone } from "@/lib/tones";

// What the image of a link preview shows. It is the same for everyone, so
// what isn't public has no card, whoever asks.
export interface ShareCard {
  title: string;
  subtitle: string | null;
  photoUrl: string | null;
  // Null for the brand's own.
  tone: Tone | null;
  cancelled: boolean;
}

interface Hosted {
  church: { name: string };
  organiser: { name: string } | null;
}

interface Shown extends Hosted {
  category: string | null;
  photoUrl: string | null;
  cancelledAt: Date | null;
}

const hostedCard = (title: string, shown: Shown): ShareCard => ({
  title,
  subtitle: hostedByLabel(shown.church.name, shown.organiser?.name),
  photoUrl: shown.photoUrl,
  tone: getCategory(shown.category)?.tone ?? null,
  cancelled: shown.cancelledAt !== null,
});

export function eventCard(
  event: (Shown & RemovableEvent & { title: string; isDraft: boolean }) | null
): ShareCard | null {
  return event && isPubliclyVisible(event)
    ? hostedCard(event.title, event)
    : null;
}

export function seriesCard(
  series: (Shown & { name: string; removedAt: Date | null }) | null
): ShareCard | null {
  return series && !series.removedAt ? hostedCard(series.name, series) : null;
}

export function churchCard(
  church: {
    name: string;
    photoUrl: string | null;
    address: { suburb: string | null; city: string } | null;
  } | null
): ShareCard | null {
  return (
    church && {
      title: church.name,
      subtitle: church.address && formatLocality(church.address),
      photoUrl: church.photoUrl,
      tone: null,
      cancelled: false,
    }
  );
}

export function organiserCard(
  organiser: {
    name: string;
    photoUrl: string | null;
    church: { name: string };
  } | null
): ShareCard | null {
  return (
    organiser && {
      title: organiser.name,
      subtitle: organiser.church.name,
      photoUrl: organiser.photoUrl,
      tone: null,
      cancelled: false,
    }
  );
}
