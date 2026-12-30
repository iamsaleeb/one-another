// `npm run test:e2e`: a fresh e2e database, a production build against it, then
// Playwright. Arguments are passed on to `playwright test`.
const { execFileSync, execSync } = require("child_process");
const { loadEnvConfig } = require("@next/env");
const { Client } = require("pg");
const { adminUrl, databaseName, e2eDatabaseUrl } = require("./database");

async function recreateDatabase(url) {
  const admin = new Client({ connectionString: adminUrl(url) });
  await admin.connect();
  try {
    const name = admin.escapeIdentifier(databaseName(url));
    await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await admin.query(`CREATE DATABASE ${name}`);
  } finally {
    await admin.end();
  }
}

async function main() {
  loadEnvConfig(process.cwd());
  // Throws before anything connects unless the name is an e2e one.
  const url = e2eDatabaseUrl(process.env);

  // Next.js, Prisma and dotenv leave variables that are already set, even to
  // "", so no .env file can put a real service back.
  const env = {
    ...process.env,
    DATABASE_URL: url,
    OTP_DEV_BYPASS: "true",
    AUTH_TRUST_HOST: "true",
    RESEND_API_KEY: "",
    FIREBASE_PROJECT_ID: "",
    BLOB_READ_WRITE_TOKEN: "",
    BLOB_STORE_ID: "",
    VERCEL_OIDC_TOKEN: "",
  };
  const run = (command) => execSync(command, { env, stdio: "inherit" });

  if (process.env.E2E_REUSE === "1") {
    process.stdout.write("e2e: reusing the last database and build\n");
  } else {
    process.stdout.write(`e2e: recreating database "${databaseName(url)}"\n`);
    await recreateDatabase(url);

    run("npx prisma migrate deploy");
    // Before the build: /series is prerendered from the database.
    run("npx prisma db seed");
    run("npm run build");
  }
  // Without a shell, so no argument can be read as shell syntax.
  execFileSync(
    process.execPath,
    [require.resolve("@playwright/test/cli"), "test", ...process.argv.slice(2)],
    { env, stdio: "inherit" }
  );
}

main().catch((error) => {
  // The message only: a whole error can carry a connection string.
  console.error(`e2e: ${error.message}`);
  process.exitCode = 1;
});
