import { z } from "zod";

// A load-more cursor comes back from the client, so it is checked as input.
export const inboxCursorSchema = z.object({
  createdAt: z.iso.datetime(),
  id: z.string().min(1),
});
