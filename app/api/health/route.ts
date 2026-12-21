import { connection, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// Asked by every deploy's smoke test, and again once production is live: is
// this deployment running, and does its database have the newest migration it
// was built with? CI migrates with its own copy of the database URL, so a
// missing migration can mean that the two point at different databases.
export async function GET() {
  await connection();
  const migration = process.env.LATEST_MIGRATION;
  try {
    const applied = await prisma.$queryRaw<unknown[]>`
      SELECT 1 FROM "_prisma_migrations"
      WHERE migration_name = ${migration}
        AND finished_at IS NOT NULL
        AND rolled_back_at IS NULL`;
    if (applied.length > 0) return NextResponse.json({ ok: true });
    console.error("[health] migration not applied:", migration);
  } catch (err) {
    console.error("[health] database check failed:", err);
  }
  return NextResponse.json({ ok: false }, { status: 503 });
}
