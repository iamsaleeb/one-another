import "server-only";
import { getFirebaseAdmin } from "@/lib/firebase-admin";

export interface PushMessage {
  title: string;
  body: string;
  data: Record<string, string>;
}

// Per device: delivered, gone for good (prune it), or failed this time.
export type DeviceResult = "ok" | "stale" | "failed";

// Sends one message to a user's devices, by their Firebase installation ids
// (FIDs), and reports each one, in order.
// Throws only when nothing could be attempted at all.
export interface PushSender {
  send(fids: string[], message: PushMessage): Promise<DeviceResult[]>;
}

// FCM's multicast limit.
const FCM_BATCH_SIZE = 500;

// What firebase-admin reports for any FID that is no longer registered.
const STALE_CODE = "messaging/installation-id-not-registered";

export const firebaseSender: PushSender = {
  async send(fids, { title, body, data }) {
    const { messaging } = getFirebaseAdmin();
    const results: DeviceResult[] = [];
    for (let i = 0; i < fids.length; i += FCM_BATCH_SIZE) {
      const response = await messaging.sendEachForMulticast({
        fids: fids.slice(i, i + FCM_BATCH_SIZE),
        notification: { title, body },
        data,
      });
      for (const res of response.responses) {
        const code = res.error?.code;
        if (res.success) results.push("ok");
        else if (code === STALE_CODE) results.push("stale");
        else {
          if (code === "messaging/mismatched-credential") {
            console.error(
              "FCM credential mismatch — check FIREBASE_PROJECT_ID and FIREBASE_CLIENT_EMAIL env vars"
            );
          }
          results.push("failed");
        }
      }
    }
    return results;
  },
};
