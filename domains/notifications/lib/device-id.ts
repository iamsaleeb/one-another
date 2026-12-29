// The Firebase installation id (FID) this device registered, kept so signing
// out can withdraw it.
// Storage can be missing or blocked; then there is nothing to withdraw.

const KEY = "push-device";

export function rememberDeviceId(fid: string): void {
  try {
    localStorage.setItem(KEY, fid);
  } catch {
    // Not stored: sign-out cannot withdraw it, the next sign-in reassigns it.
  }
}

// Kept after reading: signing out can fail and be tried again. The id belongs to
// the app's install, so whoever registers next stores the same one.
export function storedDeviceId(): string | undefined {
  try {
    return localStorage.getItem(KEY) ?? undefined;
  } catch {
    return undefined;
  }
}
