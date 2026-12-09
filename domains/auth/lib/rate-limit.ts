import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

// How many requests a key may make in a window.
export interface RateLimit {
  limit: number;
  windowSeconds: number;
}

// The limits sign-in runs under. Asking for a code sends an email, so it is
// limited per address, per network and overall: the overall cap bounds what
// someone rotating addresses and networks can send, at the cost of slowing
// everyone's sign-in while it is hit. A network's limit is generous because a
// church hall shares one IP.
export const SIGN_IN_LIMITS = {
  codePerAddress: { limit: 1, windowSeconds: 60 },
  codePerNetwork: { limit: 30, windowSeconds: 10 * 60 },
  codesOverall: { limit: 600, windowSeconds: 60 * 60 },
  checkPerAddress: { limit: 1, windowSeconds: 10 },
} satisfies Record<string, RateLimit>;

// Whether `key` has used up its requests for the current window; when it
// hasn't, this request takes one. The window is a row keyed by `key` that
// counts its requests in `attempts`: of two requests at once only one can
// create it, and each takes a place by raising the count while it is under
// the limit, so none share one.
export async function isRateLimited(
  key: string,
  { limit, windowSeconds }: RateLimit
): Promise<boolean> {
  const identifier = `ratelimit:${key}`;
  const now = new Date();
  await prisma.verificationToken.deleteMany({
    where: { identifier, expires: { lte: now } },
  });

  const takePlace = async () => {
    const { count } = await prisma.verificationToken.updateMany({
      where: { identifier, expires: { gt: now }, attempts: { lt: limit } },
      data: { attempts: { increment: 1 } },
    });
    return count > 0;
  };

  if (await takePlace()) return false;
  try {
    await prisma.verificationToken.create({
      data: {
        identifier,
        token: "rate-limit",
        expires: new Date(now.getTime() + windowSeconds * 1000),
        attempts: 1,
      },
    });
    return false;
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    )
      // Another request opened the window first; it may still have room.
      return !(await takePlace());
    throw err;
  }
}
