import { z } from "zod";

export const searchParamsSchema = z.object({
  q: z.string().optional(),
  type: z.enum(["all", "events", "churches"]).default("all"),
  when: z.enum(["today", "tomorrow", "weekend"]).optional(),
  category: z.string().optional(),
  // Only what the Churches the user follows hold.
  // A value it doesn't know means off, rather than losing the whole search.
  following: z
    .unknown()
    .transform((v) => v === "1")
    .catch(false),
});

export type SearchParams = z.output<typeof searchParamsSchema>;
