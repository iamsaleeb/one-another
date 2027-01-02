import { connection } from "next/server";
import { androidAssetLinks } from "@/domains/sharing/lib/app-links";

// Read by Android when it installs the app.
export async function GET(): Promise<Response> {
  await connection();
  const links = androidAssetLinks({
    ANDROID_APP_ID: process.env.ANDROID_APP_ID,
    ANDROID_CERT_FINGERPRINTS: process.env.ANDROID_CERT_FINGERPRINTS,
  });
  return links ? Response.json(links) : new Response(null, { status: 404 });
}
