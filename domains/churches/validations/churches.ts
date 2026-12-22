import { z } from "zod";

export const addToTeamSchema = z.object({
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

export const removeFromTeamSchema = z.object({
  churchId: z.string({ error: "Church is required" }).min(1),
  targetUserId: z.string({ error: "User is required" }).min(1),
});

export type AddToTeamInput = z.infer<typeof addToTeamSchema>;
export type RemoveFromTeamInput = z.infer<typeof removeFromTeamSchema>;
