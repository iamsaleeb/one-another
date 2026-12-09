import { devSignInEnabled } from "../dev-sign-in";

const env = process.env as Record<string, string | undefined>;
const saved = {
  VERCEL_ENV: env.VERCEL_ENV,
  OTP_DEV_BYPASS: env.OTP_DEV_BYPASS,
};

afterEach(() => {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete env[key];
    else env[key] = value;
  }
});

function set(vercelEnv: string | undefined, flag: string | undefined) {
  if (vercelEnv === undefined) delete env.VERCEL_ENV;
  else env.VERCEL_ENV = vercelEnv;
  if (flag === undefined) delete env.OTP_DEV_BYPASS;
  else env.OTP_DEV_BYPASS = flag;
}

describe("devSignInEnabled", () => {
  it.each([
    ["a local server", undefined],
    ["a preview", "preview"],
  ])("is on for %s that asks for it", (_label, vercelEnv) => {
    set(vercelEnv, "true");
    expect(devSignInEnabled()).toBe(true);
  });

  it.each([
    ["a local server", undefined],
    ["a preview", "preview"],
  ])("is off for %s that doesn't ask for it", (_label, vercelEnv) => {
    set(vercelEnv, undefined);
    expect(devSignInEnabled()).toBe(false);
  });

  it("is off for any value but true", () => {
    set(undefined, "1");
    expect(devSignInEnabled()).toBe(false);
  });

  it("is off in production, even when asked for", () => {
    set("production", "true");
    expect(devSignInEnabled()).toBe(false);
  });
});
