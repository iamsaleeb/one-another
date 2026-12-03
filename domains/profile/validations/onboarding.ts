import { z } from "zod";
import { LIMITS, text } from "@/lib/validations/limits";

export const onboardingSchema = z.object({
  name: text(LIMITS.personName).min(2, "Name must be at least 2 characters"),
  phone: text(LIMITS.phone).optional(),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format")
    .refine((val) => !isNaN(new Date(val).getTime()), "Invalid date")
    .refine(
      (val) => new Date(val) <= new Date(),
      "Date of birth cannot be in the future"
    )
    .optional(),
  image: z.url().optional(),
});

export type OnboardingInput = z.infer<typeof onboardingSchema>;
