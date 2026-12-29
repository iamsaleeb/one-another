import type { CapacitorConfig } from "@capacitor/cli";

function loadConfig(env: { NODE_ENV: string; CAP_SERVER_URL?: string }) {
  jest.replaceProperty(process, "env", env as NodeJS.ProcessEnv);
  let config: CapacitorConfig | undefined;
  jest.isolateModules(() => {
    config = jest.requireActual<{ default: CapacitorConfig }>(
      "../capacitor.config"
    ).default;
  });
  return config;
}

afterEach(() => jest.restoreAllMocks());

describe("capacitor.config", () => {
  it("refuses a production app without a server address", () => {
    expect(() => loadConfig({ NODE_ENV: "production" })).toThrow(
      /CAP_SERVER_URL/
    );
  });

  it("refuses a production app with an empty server address", () => {
    expect(() =>
      loadConfig({ NODE_ENV: "production", CAP_SERVER_URL: "" })
    ).toThrow(/CAP_SERVER_URL/);
  });

  it("opens the given server in a production app", () => {
    const config = loadConfig({
      NODE_ENV: "production",
      CAP_SERVER_URL: "https://staging.one-another.app",
    });
    expect(config?.server).toMatchObject({
      url: "https://staging.one-another.app",
      cleartext: false,
    });
  });

  it("opens the local dev server in a development app", () => {
    const config = loadConfig({ NODE_ENV: "development" });
    expect(config?.server?.url).toBe("http://192.168.0.3:3000");
  });
});
