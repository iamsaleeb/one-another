"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { DEFAULT_RADIUS, RADIUS_OPTIONS, type Radius } from "../config";
import { devicePosition } from "../lib/device";
import type { NamedChurch, NearOrigin, NearResult } from "../lib/near";

// How far to look, or not to look by distance at all.
export type Reach = Radius | "anywhere";

// What the user chose, kept on the device: the Church to measure from, if
// any, and how far to look.
const CHURCH_KEY = "near-church";
const REACH_KEY = "near-reach";

function remembered(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function remember(key: string, value: string | null) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    // Private browsing: it is asked again next time.
  }
}

// The Church the user chose to measure from. Read only on the device.
export function rememberedChurchId(): string | null {
  return remembered(CHURCH_KEY);
}

function toReach(value: string | null): Reach {
  if (value === "anywhere") return value;
  return RADIUS_OPTIONS.find((r) => String(r) === value) ?? DEFAULT_RADIUS;
}

// The device's choice is read once; later choices are held in state.
const subscribe = () => () => {};

export interface NearQuery {
  origin: NearOrigin;
  radius: Radius;
}

export type NearState<T> =
  | { status: "loading" }
  | { status: "error" }
  // Not looking by distance: the user chose "Anywhere".
  | { status: "anywhere" }
  // There is nowhere to measure from until the user picks a Church.
  | { status: "pick" }
  | {
      status: "ready";
      query: NearQuery;
      church: NamedChurch | null;
      result: T;
    };

interface Request {
  reach: Reach;
  // Left out until it is worked out: the Church chosen before, else the device.
  origin?: NearOrigin;
}

// Runs a "Near me" search: from the Church the user chose last time, else
// from where the device is, else from a Church the server works out. `search`
// must be the same function on every render; a new one searches again.
export function useNear<T>(
  search: (query: NearQuery) => Promise<NearResult<T>>
) {
  // Undefined until the device says what the user chose last time: the
  // server can't know, and both renders must agree.
  const stored = useSyncExternalStore(
    subscribe,
    () => remembered(REACH_KEY),
    () => undefined
  );
  const initial = useMemo<Request | null>(
    () => (stored === undefined ? null : { reach: toReach(stored) }),
    [stored]
  );
  const [chosen, setRequest] = useState<Request | null>(null);
  const request = chosen ?? initial;
  const [answer, setAnswer] = useState<{
    request: Request;
    search: typeof search;
    // Where it was measured from, so a wider search needn't ask again.
    origin?: NearOrigin;
    state: NearState<T>;
  }>();

  useEffect(() => {
    if (!request || request.reach === "anywhere") return;
    const radius = request.reach;
    // Only the newest request may answer.
    let stale = false;
    (async () => {
      let origin: NearOrigin | undefined;
      let state: NearState<T>;
      try {
        const churchId = remembered(CHURCH_KEY);
        origin = request.origin;
        if (origin === undefined)
          origin = churchId ? { churchId } : await devicePosition();
        if (stale) return;
        let result = await search({ origin, radius });
        if (!result && origin && "churchId" in origin && !stale) {
          // That Church has gone, or lost its address: carry on without it.
          remember(CHURCH_KEY, null);
          origin = await devicePosition();
          if (stale) return;
          result = await search({ origin, radius });
        }
        state = result
          ? {
              status: "ready",
              query: { origin, radius },
              church: result.church,
              result,
            }
          : { status: "pick" };
      } catch {
        state = { status: "error" };
      }
      if (stale) return;
      setAnswer({ request, search, origin, state });
    })();
    return () => {
      stale = true;
    };
  }, [request, search]);

  // An answer to an earlier request, or to another search, says nothing
  // about this one.
  const current =
    answer?.request === request && answer?.search === search
      ? answer
      : undefined;
  const reach = request?.reach ?? DEFAULT_RADIUS;
  const state: NearState<T> =
    request?.reach === "anywhere"
      ? { status: "anywhere" }
      : (current?.state ?? { status: "loading" });
  // Where this request measured from, kept when only the reach changes. An
  // older answer would undo a Church chosen since.
  const origin = current ? current.origin : request?.origin;

  return {
    state,
    reach,
    setReach: (next: Reach) => {
      remember(REACH_KEY, String(next));
      setRequest({ reach: next, origin });
    },
    // Null goes back to the device's own position.
    measureFrom: (churchId: string | null) => {
      // Choosing where to look from means looking by distance.
      const next = reach === "anywhere" ? DEFAULT_RADIUS : reach;
      remember(CHURCH_KEY, churchId);
      remember(REACH_KEY, String(next));
      setRequest({ reach: next, origin: churchId ? { churchId } : undefined });
    },
    retry: () => request && setRequest({ ...request }),
  };
}
