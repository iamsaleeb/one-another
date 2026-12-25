import { ResourceType } from "@prisma/client";
import { z } from "zod";

// An AccessResource, as trigger data.
export const resource = z.object({
  type: z.enum(ResourceType),
  id: z.string(),
});
