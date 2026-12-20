import { connection, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// Asked by the production deploy before and after it goes live: is this
// deployment running, and can it reach its database?
export async function GET() {
  await connection();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[health] database unreachable:", err);
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
