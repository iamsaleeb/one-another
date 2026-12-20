import { type Prisma, PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { createCaslExtension } from "@casl/prisma";

function logLevels(): Prisma.LogLevel[] {
  switch (process.env.NODE_ENV) {
    case "development":
      return ["query", "error", "warn"];
    // Tests provoke database errors on purpose and assert on what is thrown.
    case "test":
      return [];
    default:
      return ["error"];
  }
}

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString)
    throw new Error("DATABASE_URL environment variable is not set");
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({
    adapter,
    log: logLevels(),
  }).$extends(createCaslExtension());
}

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined;
};

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

globalForPrisma.prisma = prisma;

// The client or an interactive transaction: what a write that may join a
// caller's transaction accepts.
export type Db = Omit<
  typeof prisma,
  "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends"
>;
