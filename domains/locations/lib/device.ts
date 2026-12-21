import { Geolocation } from "@capacitor/geolocation";
import { roughly, type Point } from "./near";

let asking: Promise<Point | null> | null = null;

// The device's rough position, or null if the user said no or it can't be
// found. Asks for permission the first time, so call it only when the user
// has asked for something near them.
export function devicePosition(): Promise<Point | null> {
  // Android refuses a second request while the first is still asking.
  asking ??= find().finally(() => {
    asking = null;
  });
  return asking;
}

async function find(): Promise<Point | null> {
  try {
    const { coords } = await Geolocation.getCurrentPosition({
      enableHighAccuracy: false,
      timeout: 10_000,
      maximumAge: 5 * 60_000,
    });
    return roughly(coords);
  } catch {
    // Refused, switched off, or an installed app older than this feature.
    return null;
  }
}
