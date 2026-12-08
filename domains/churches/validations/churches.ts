import { z } from "zod";

export const addEventManagerSchema = z.object({
  churchId: z
    .string({ error: "Church is required" })
    .min(1, "Church is required"),
  email: z
    .string({ error: "Email is required" })
    .trim()
    .toLowerCase()
    .min(1, "Email is required")
    .pipe(z.email({ error: "Invalid email address" })),
});

export const removeEventManagerSchema = z.object({
  churchId: z.string({ error: "Church is required" }).min(1),
  targetUserId: z.string({ error: "User is required" }).min(1),
});

export type AddEventManagerInput = z.infer<typeof addEventManagerSchema>;
export type RemoveEventManagerInput = z.infer<typeof removeEventManagerSchema>;
