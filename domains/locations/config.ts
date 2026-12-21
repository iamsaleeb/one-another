// Where address search looks, as two-letter country codes.
// TODO: Australia first; the aim is worldwide. Google accepts at most 15
// codes, so going worldwide means sending none, not listing every country.
export const ADDRESS_COUNTRIES = ["au"];

// How much must be typed before a search is worth its share of the limit.
export const MIN_SEARCH_TEXT = 3;

// Google allows coordinates to be kept for 30 days. They are looked up again
// from day 20, which leaves ten daily runs to succeed, and are dropped on day
// 29 if none did.
export const REFRESH_AFTER_DAYS = 20;
export const DROP_AFTER_DAYS = 29;

// How far "Near me" looks, in kilometres.
export const RADIUS_OPTIONS = [10, 25, 50, 100] as const;
export type Radius = (typeof RADIUS_OPTIONS)[number];
export const DEFAULT_RADIUS: Radius = 100;
