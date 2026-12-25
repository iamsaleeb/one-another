import { z } from "zod";

// A record's id as a Server Action receives it. TypeScript doesn't check what
// a client really sends, and Prisma reads an object as a filter.
export const idSchema = z.string().min(1).max(64);

// Where a list's next page starts: an id, or null for the first page.
export const cursorSchema = idSchema.nullable();
