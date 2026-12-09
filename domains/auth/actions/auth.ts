"use server";

import { signIn, signOut, auth } from "@/auth";
import { AuthError } from "next-auth";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  emailSchema,
  requestOtpSchema,
  type RequestOtpInput,
} from "../validations/auth";
import type { ActionResult } from "@/lib/types/action";
import { safeRedirectPath } from "@/lib/app-path";
import { generateOtp, storeOtp, isOtpRateLimited } from "../email/otp";
import { sendLoginOtp } from "../email/send-login-otp";
import { deleteUserUploads } from "@/domains/upload/lib/delete-user-uploads";
import { headers } from "next/headers";
import { DEV_SIGN_IN_CODE, devSignInEnabled } from "../lib/dev-sign-in";

export async function requestOtpAction(
  data: RequestOtpInput
): Promise<ActionResult> {
  const parsed = requestOtpSchema.safeParse(data);
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const { email } = parsed.data;

  // Per address, and per network so one sender can't email address after
  // address. The network limit is generous: a church hall shares one IP.
  const ip = await clientIp();
  if (
    (ip &&
      (await isOtpRateLimited(
        `ip:${ip}`,
        IP_WINDOW_SECONDS,
        IP_REQUESTS_PER_WINDOW
      ))) ||
    (await isOtpRateLimited(`auth:${email}`))
  ) {
    return {
      error: "Too many requests. Please wait a moment before trying again.",
    };
  }

  // The account itself is made on sign-in (see auth.ts), not here, so asking
  // for codes leaves no rows behind.
  const devCode = devSignInEnabled();
  const otp = devCode ? DEV_SIGN_IN_CODE : generateOtp();
  await storeOtp(`auth:${email}`, otp);

  if (!devCode) {
    try {
      await sendLoginOtp(email, otp);
    } catch (err) {
      console.error("Failed to send OTP email:", err);
      return {
        error: "We couldn't send your code. Please try again in a minute.",
      };
    }
  }

  return {};
}

const IP_WINDOW_SECONDS = 10 * 60;
const IP_REQUESTS_PER_WINDOW = 30;

// Vercel sets both headers itself, so a client can't choose its own.
async function clientIp(): Promise<string | null> {
  const h = await headers();
  return (
    h.get("x-real-ip") ??
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    null
  );
}

export async function verifyOtpAction(
  email: string,
  otp: string,
  callbackUrl?: string
): Promise<ActionResult> {
  const emailParsed = emailSchema.safeParse(email);
  if (!emailParsed.success) {
    return { error: "Invalid request." };
  }
  const normalised = emailParsed.data;

  const rateLimited = await isOtpRateLimited(`verify:${normalised}`, 10);
  if (rateLimited) {
    return { error: "Too many requests. Please wait before trying again." };
  }

  try {
    await signIn("otp", {
      email: normalised,
      otp,
      redirectTo: safeRedirectPath(callbackUrl),
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: "Sign-in failed. Please try again." };
    }
    throw error; // Re-throw NEXT_REDIRECT
  }

  return {};
}

// `pushToken` is this device's push token, if it has one: the device stops
// getting the user's notifications once they have signed out of it. Their
// other devices keep theirs.
export async function signOutAction(pushToken?: string) {
  const session = await auth();
  if (session?.user?.id && typeof pushToken === "string" && pushToken) {
    await prisma.pushToken.deleteMany({
      where: { token: pushToken, userId: session.user.id },
    });
  }
  await signOut({ redirectTo: "/login" });
}

export async function deleteAccountAction(): Promise<ActionResult> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    await signOut({ redirectTo: "/login" });
    return {};
  }

  // A Church needs an admin; the last one hands over before leaving.
  const soleAdminOf = await prisma.church.findMany({
    where: {
      AND: [
        { memberships: { some: { userId, role: "CHURCH_ADMIN" } } },
        {
          memberships: {
            none: { userId: { not: userId }, role: "CHURCH_ADMIN" },
          },
        },
      ],
    },
    select: { name: true },
  });
  if (soleAdminOf.length > 0) {
    const names = soleAdminOf.map((c) => c.name).join(", ");
    return {
      error: `You're the only admin of ${names}. Approve another admin before deleting your account.`,
    };
  }

  await prisma.user.delete({ where: { id: userId } });
  // Best effort: a storage outage must not keep the account alive.
  await deleteUserUploads(userId).catch((e) =>
    console.error("[deleteAccount] blob cleanup failed", e)
  );
  await signOut({ redirectTo: "/login" });
  return {};
}
