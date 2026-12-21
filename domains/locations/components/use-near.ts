"use client";

import { useEffect, useState } from "react";
import { DEFAULT_RADIUS, type Radius } from "../config";
import { devicePosition } from "../lib/device";
import type { NamedChurch, NearOrigin, NearResult } from "../lib/near";

// The Church the user chose to measure from, if any. Kept on the device.
const CHURCH_KEY = "near-church";

function rememberedChurch(): string | null {
  try {
    return localStorage.getItem(CHURCH_KEY);
  } catch {
    return null;
  }
}

function rememberChurch(id: string | null) {
  try {
    if (id) localStorage.setItem(CHURCH_KEY, id);
    else localStorage.removeItem(CHURCH_KEY);
  } catch {
    // Private browsing: it is asked again next time.
  }
}

export interface NearQuery {
  origin: NearOrigin;
  radius: Radius;
}

export type NearState<T> =
  | { status: "loading" }
  | { status: "error" }
  // There is nowhere to measure from until the user picks a Church.
  | { status: "pick" }
  | {
      status: "ready";
      query: NearQuery;
      church: NamedChurch | null;
      result: T;
    };

interface Request {
  radius: Radius;
  // Left out until it is worked out: the Church chosen before, else the device.
  origin?: NearOrigin;
}

// Runs a "Near me" search: from the Church the user chose last time, else
// from where the device is, else from a Church the server works out. `search`
// must be the same function on every render.
export function useNear<T>(
  search: (query: NearQuery) => Promise<NearResult<T>>
) {
  const [request, setRequest] = useState<Request>({ radius: DEFAULT_RADIUS });
  const [answer, setAnswer] = useState<{
    request: Request;
    // Where it was measured from, so a wider search needn't ask again.
    origin?: NearOrigin;
    state: NearState<T>;
  }>();

  useEffect(() => {
    // Only the newest request may answer.
    let stale = false;
    (async () => {
      let origin: NearOrigin | undefined;
      let state: NearState<T>;
      try {
        const { radius } = request;
        const churchId = rememberedChurch();
        origin = request.origin;
        if (origin === undefined)
          origin = churchId ? { churchId } : await devicePosition();
        if (stale) return;
        let result = await search({ origin, radius });
        if (!result && origin && "churchId" in origin && !stale) {
          // That Church has gone, or lost its address: carry on without it.
          rememberChurch(null);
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
      setAnswer({ request, origin, state });
    })();
    return () => {
      stale = true;
    };
  }, [request, search]);

  // An answer to an earlier request says nothing about this one.
  const current = answer?.request === request ? answer : undefined;
  const state: NearState<T> = current?.state ?? { status: "loading" };

  return {
    state,
    radius: request.radius,
    setRadius: (radius: Radius) =>
      setRequest({ radius, origin: current ? current.origin : request.origin }),
    // Null goes back to the device's own position.
    measureFrom: (churchId: string | null) => {
      rememberChurch(churchId);
      setRequest({
        radius: request.radius,
        origin: churchId ? { churchId } : undefined,
      });
    },
    retry: () => setRequest({ ...request }),
  };
}
