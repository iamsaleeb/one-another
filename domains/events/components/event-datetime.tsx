"use client";

import { useSyncExternalStore } from "react";
import { formatEventDatetime } from "@/lib/datetime";

const subscribe = () => () => {};

/**
 * Renders a datetime in the user's local browser timezone. The server can't
 * know that timezone, so it renders UTC, and the browser replaces it as soon
 * as the page hydrates.
 */
export function EventDatetime({ datetime }: { datetime: Date | null }) {
  const text = useSyncExternalStore(
    subscribe,
    () => datetime && formatEventDatetime(datetime),
    () => datetime && formatEventDatetime(datetime, "UTC")
  );
  return <span>{text ?? "Date TBD"}</span>;
}
