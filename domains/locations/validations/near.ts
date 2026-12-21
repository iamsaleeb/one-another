import { z } from "zod";
import { RADIUS_OPTIONS, type Radius } from "../config";
import { roughly } from "../lib/near";

const nearOriginSchema = z
  .union([
    z
      .object({
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
      })
      .strict()
      .transform(roughly),
    z.object({ churchId: z.string().min(1).max(64) }).strict(),
  ])
  .nullable();

export const nearQuerySchema = z.object({
  origin: nearOriginSchema,
  radius: z
    .number()
    .refine((n): n is Radius =>
      (RADIUS_OPTIONS as readonly number[]).includes(n)
    ),
});
