import { devSignInEnabled } from "../dev-sign-in";

const env = process.env as Record<string, string | undefined>;
const saved = { ...env };

afterEach(() => {
  for (const key of ["VERCEL_ENV", "NODE_ENV", "OTP_DEV_BYPASS"])
    env[key] = saved[key];
});

function set(vercelEnv?: string, nodeEnv?: string, flag?: string) {
  env.VERCEL_ENV = vercelEnv;
  env.NODE_ENV = nodeEnv;
  env.OTP_DEV_BYPASS = flag;
  if (vercelEnv === undefined) delete env.VERCEL_ENV;
  if (flag === undefined) delete env.OTP_DEV_BYPASS;
}

describe("devSignInEnabled", () => {
  it("is on for the local dev server", () => {
    set(undefined, "development");
    expect(devSignInEnabled()).toBe(true);
  });

  it("is on for a preview that asks for it", () => {
    set("preview", "production", "true");
    expect(devSignInEnabled()).toBe(true);
  });

  it("is off for a preview that doesn't ask for it", () => {
    set("preview", "production");
    expect(devSignInEnabled()).toBe(false);
  });

  it("is off in production, even when asked for", () => {
    set("production", "production", "true");
    expect(devSignInEnabled()).toBe(false);
  });

  it("is off in production even on a development server", () => {
    set("production", "development");
    expect(devSignInEnabled()).toBe(false);
  });
});
