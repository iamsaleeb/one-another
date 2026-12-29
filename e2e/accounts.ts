// Seeded users the suite signs in as, one per level of access it needs.
export const ACCOUNTS = {
  member: "user2@example.com",
  churchTeam: "churchteam@example.com",
  churchAdmin: "churchadmin3@example.com",
  organiserAdmin: "sundayschool@example.com",
  organiserTeam: "youthteam@example.com",
  seriesManager: "seriesmanager@example.com",
  seriesEditor: "serieseditor@example.com",
  platformAdmin: "platformadmin@example.com",
} as const;

export type Account = keyof typeof ACCOUNTS;

// Where auth.setup.ts saves a signed-in session.
export function sessionFile(account: Account): string {
  return `e2e/.auth/${account}.json`;
}
