"use server";

import { randomUUID } from "crypto";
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
import { codeIdentifier, generateOtp, storeOtp } from "../email/otp";
import { isRateLimited, SIGN_IN_LIMITS } from "../lib/rate-limit";
import { networkOf } from "../lib/network";
import {
  currentSignInRequest,
  rememberSignInRequest,
} from "../lib/sign-in-request";
import { sendLoginOtp } from "../email/send-login-otp";
import { accountDeleted } from "@/domains/events/lifecycle";
import { deleteUserUploads } from "@/domains/upload/lib/delete-user-uploads";
import { headers } from "next/headers";
import { DEV_SIGN_IN_CODE, devSignInEnabled } from "../lib/dev-sign-in";

// `devCode` is the code to sign in with when this server takes the test
// code instead of emailing one, so the form can say which.
export async function requestOtpAction(
  data: RequestOtpInput
): Promise<ActionResult & { devCode?: string }> {
  const parsed = requestOtpSchema.safeParse(data);
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const { email } = parsed.data;

  // The limits are on emails sent. The test code sends none, and testers share
  // the seeded accounts, so they would lock each other out.
  const acceptsDevCode = devSignInEnabled();
  if (!acceptsDevCode && (await codeRequestLimited(email))) {
    return {
      error: "Too many requests. Please wait a moment before trying again.",
    };
  }

  // The account itself is made on sign-in (see signInWithCode), not here, so
  // asking for codes leaves no rows behind.
  const otp = acceptsDevCode ? DEV_SIGN_IN_CODE : generateOtp();
  const requestId = randomUUID();
  await storeOtp(codeIdentifier(email, requestId), otp);
  await rememberSignInRequest(requestId);

  if (acceptsDevCode) return { devCode: DEV_SIGN_IN_CODE };

  try {
    await sendLoginOtp(email, otp);
  } catch (err) {
    console.error("Failed to send OTP email:", err);
    return {
      error: "We couldn't send your code. Please try again in a minute.",
    };
  }
  return {};
}

// Checked narrowest first, so a request refused for its address doesn't use
// up its network's or everyone's allowance. A request with no IP (only off
// Vercel) is held to the address and overall limits.
async function codeRequestLimited(email: string): Promise<boolean> {
  if (await isRateLimited(`auth:${email}`, SIGN_IN_LIMITS.codePerAddress))
    return true;
  const ip = await clientIp();
  if (
    ip &&
    (await isRateLimited(`ip:${networkOf(ip)}`, SIGN_IN_LIMITS.codePerNetwork))
  )
    return true;
  return isRateLimited("codes", SIGN_IN_LIMITS.codesOverall);
}

// Vercel sets x-real-ip to the connecting address itself, so a client can't
// choose it. x-forwarded-for is not read: off Vercel a client can set it.
async function clientIp(): Promise<string | null> {
  return (await headers()).get("x-real-ip");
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

  const requestId = await currentSignInRequest();
  if (!requestId)
    return { error: "Your code has expired. Please request a new code." };

  // Per browser, so nobody can hold up another person's sign-in.
  const rateLimited = await isRateLimited(
    `verify:${requestId}`,
    SIGN_IN_LIMITS.checkPerBrowser
  );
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
        { grants: { some: { userId, role: "CHURCH_ADMIN" } } },
        {
          grants: {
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

  const afterCommit = await prisma.$transaction(async (tx) => {
    const leaveEvents = await accountDeleted(tx, userId);
    await tx.user.delete({ where: { id: userId } });
    return leaveEvents;
  });
  afterCommit();
  // Best effort: a storage outage must not keep the account alive.
  await deleteUserUploads(userId).catch((e) =>
    console.error("[deleteAccount] blob cleanup failed", e)
  );
  await signOut({ redirectTo: "/login" });
  return {};
}
