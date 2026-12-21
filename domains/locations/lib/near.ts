// "Near me": what the browser asks for and gets back. Safe to import from
// client components.

export interface Point {
  latitude: number;
  longitude: number;
}

// About a kilometre: enough to find what is nearby, not where someone lives.
export function roughly({ latitude, longitude }: Point): Point {
  const round = (n: number) => Math.round(n * 100) / 100;
  return { latitude: round(latitude), longitude: round(longitude) };
}

// Measured from the user's rough position, or from a Church. Null means "work
// out a Church for me".
export type NearOrigin = Point | { churchId: string } | null;

export interface NamedChurch {
  id: string;
  name: string;
}

// What was found, and the Church it was measured from, if not the user. Null
// when there is nowhere to measure from, so the user must pick a Church.
export type NearResult<T> = (T & { church: NamedChurch | null }) | null;

export function formatDistance(metres: number): string {
  const km = Math.round(metres / 1000);
  return km < 1 ? "< 1 km" : `${km} km`;
}
