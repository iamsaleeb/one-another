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

// Returns the stored id and forgets it.
export function takeDeviceId(): string | undefined {
  try {
    const fid = localStorage.getItem(KEY) ?? undefined;
    localStorage.removeItem(KEY);
    return fid;
  } catch {
    return undefined;
  }
}
