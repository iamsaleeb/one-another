import { adminUrl, databaseName, e2eDatabaseUrl } from "../database";

const url = (env: Record<string, string>) =>
  e2eDatabaseUrl(env as unknown as NodeJS.ProcessEnv);

it("adds _e2e to the dev database's name and keeps the query", () => {
  expect(
    url({ DATABASE_URL: "postgresql://u:p@h:5432/app?sslmode=require" })
  ).toBe("postgresql://u:p@h:5432/app_e2e?sslmode=require");
});

it("uses E2E_DATABASE_URL when set", () => {
  expect(
    url({
      DATABASE_URL: "postgresql://h/app",
      E2E_DATABASE_URL: "postgresql://h/other_e2e",
    })
  ).toBe("postgresql://h/other_e2e");
});

it("refuses a database whose name does not end in _e2e", () => {
  expect(() => url({ E2E_DATABASE_URL: "postgresql://h/app" })).toThrow(
    'Refusing to touch database "app": e2e databases must end in "_e2e"'
  );
});

it.each(["postgresql://h/app/x_e2e", "postgresql://h/app%2Fx_e2e"])(
  "refuses a name that is not plain, as in %s",
  (value) => {
    expect(() => url({ E2E_DATABASE_URL: value })).toThrow(
      'Refusing to touch database "app/x_e2e": e2e database names use only letters, digits, "_" and "-"'
    );
  }
);

it("accepts a postgres: URL", () => {
  expect(url({ E2E_DATABASE_URL: "postgres://h/my-app_e2e" })).toBe(
    "postgres://h/my-app_e2e"
  );
});

it("refuses a URL that is not a Postgres one, without repeating it", () => {
  expect(() => url({ E2E_DATABASE_URL: "mysql://u:secret@h/app_e2e" })).toThrow(
    /^The e2e database URL must start with postgres: or postgresql:$/
  );
});

// Postgres cuts a name to 63 bytes, which would drop "_e2e" and leave the
// name of another database.
it("refuses a name Postgres would cut short", () => {
  const dev = "a".repeat(63);
  expect(() => url({ DATABASE_URL: `postgresql://h/${dev}` })).toThrow(
    "longer than 63 bytes"
  );
});

it("fails when no database is configured", () => {
  expect(() => url({})).toThrow("Set E2E_DATABASE_URL or DATABASE_URL");
});

it("names the database and the server's maintenance database", () => {
  expect(databaseName("postgresql://h/app_e2e?x=1")).toBe("app_e2e");
  expect(adminUrl("postgresql://h/app_e2e?x=1")).toBe(
    "postgresql://h/postgres?x=1"
  );
});
