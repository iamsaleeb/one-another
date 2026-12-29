import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";

const registerDeviceSchema = z.object({
  // A Firebase installation id. Firebase says to treat it as opaque, so this
  // only refuses what is far too long to be one.
  fid: z.string().min(1).max(512),
  platform: z.enum(["android", "ios"]),
});

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = registerDeviceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const { fid, platform } = parsed.data;

  await prisma.pushDevice.upsert({
    where: { fid },
    update: { userId: session.user.id, platform },
    create: { fid, platform, userId: session.user.id },
  });

  return NextResponse.json({ ok: true });
}
