import { connection } from "next/server";
import { appleAppSiteAssociation } from "@/domains/sharing/lib/app-links";

// Read by Apple, which passes it on to iPhones that install the app.
export async function GET(): Promise<Response> {
  await connection();
  const association = appleAppSiteAssociation({
    APPLE_APP_ID: process.env.APPLE_APP_ID,
  });
  return association
    ? Response.json(association)
    : new Response(null, { status: 404 });
}
