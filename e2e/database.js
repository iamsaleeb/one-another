// The database the e2e suite drops, migrates and seeds: E2E_DATABASE_URL, or
// DATABASE_URL with "_e2e" appended to its database name. Its name must end in
// "_e2e", which keeps the dev database safe.

const SUFFIX = "_e2e";

function databaseName(url) {
  return decodeURIComponent(new URL(url).pathname.slice(1));
}

function withDatabase(url, name) {
  const next = new URL(url);
  next.pathname = `/${name}`;
  return next.toString();
}

function assertE2eDatabase(name) {
  if (!name.endsWith(SUFFIX))
    throw new Error(
      `Refusing to touch database "${name}": e2e databases must end in "${SUFFIX}"`
    );
  // Postgres cuts longer names short, which would lose the suffix.
  if (Buffer.byteLength(name) > 63)
    throw new Error(
      `Refusing to touch database "${name}": its name is longer than 63 bytes`
    );
}

function e2eDatabaseUrl(env) {
  let url = env.E2E_DATABASE_URL;
  if (!url) {
    const dev = env.DATABASE_URL;
    if (!dev) throw new Error("Set E2E_DATABASE_URL or DATABASE_URL");
    url = withDatabase(dev, `${databaseName(dev)}${SUFFIX}`);
  }
  assertE2eDatabase(databaseName(url));
  return url;
}

// The server's maintenance database, for CREATE/DROP DATABASE.
function adminUrl(url) {
  return withDatabase(url, "postgres");
}

module.exports = { adminUrl, databaseName, e2eDatabaseUrl };
