"use server";

import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { trigger } from "@/domains/notifications/triggers";
import { updateTag } from "next/cache";
import {
  onboardingSchema,
  type OnboardingInput,
} from "../validations/onboarding";
import type { ActionResult } from "@/lib/types/action";
import { parseDateOfBirth } from "@/lib/datetime";

const GET_STARTED_NUDGE_AFTER_MS = 3 * 24 * 3_600_000;

export async function completeOnboardingAction(
  data: OnboardingInput
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "You must be logged in." };
  }

  const parsed = onboardingSchema.safeParse(data);
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const { name, phone, dateOfBirth, image } = parsed.data;

  const userId = session.user.id;
  await prisma.$transaction(async (tx) => {
    const before = await tx.user.findUnique({
      where: { id: userId },
      select: { onboardingCompleted: true },
    });
    await tx.user.update({
      where: { id: userId },
      data: {
        name,
        phone: phone || null,
        dateOfBirth: dateOfBirth ? parseDateOfBirth(dateOfBirth) : null,
        image: image || null,
        onboardingCompleted: true,
      },
    });
    // Only the first completion: saving again must not nudge again.
    if (before?.onboardingCompleted) return;
    await trigger(tx, {
      type: "NUDGE_GET_STARTED",
      key: `get-started:${userId}`,
      data: { userId },
      fireAt: new Date(Date.now() + GET_STARTED_NUDGE_AFTER_MS),
    });
  });

  updateTag(`user-${userId}`);

  return {};
}
