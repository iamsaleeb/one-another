import { cookies, headers } from "next/headers";
import { z } from "zod";
import { CODE_TTL_MINUTES } from "../email/otp";

// Names the browser's latest request for a sign-in code. A code works only
// with the id it was asked for under, so nobody else can guess at it, replace
// it or use up its attempts.
const COOKIE = "sign-in-request";

export async function rememberSignInRequest(id: string): Promise<void> {
  const [jar, sent] = await Promise.all([cookies(), headers()]);
  jar.set(COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    // Local servers use plain http, where WebKit drops a secure cookie.
    secure: sent.get("x-forwarded-proto") === "https",
    maxAge: CODE_TTL_MINUTES * 60,
  });
}

// Null when this browser hasn't asked for a code, or it has expired.
export async function currentSignInRequest(): Promise<string | null> {
  const value = (await cookies()).get(COOKIE)?.value;
  return z.uuid().safeParse(value).data ?? null;
}
