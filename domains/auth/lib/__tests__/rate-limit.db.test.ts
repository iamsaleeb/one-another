import { isRateLimited } from "../rate-limit";

const KEY = "auth:user@example.com";
const ONCE = { limit: 1, windowSeconds: 60 };

describe("isRateLimited", () => {
  it("limits a second request inside the window", async () => {
    expect(await isRateLimited(KEY, ONCE)).toBe(false);
    expect(await isRateLimited(KEY, ONCE)).toBe(true);
  });

  it("opens again once the window has passed", async () => {
    expect(await isRateLimited(KEY, { limit: 1, windowSeconds: -1 })).toBe(
      false
    );
    expect(await isRateLimited(KEY, ONCE)).toBe(false);
  });

  it("keeps each key's window to itself", async () => {
    expect(await isRateLimited(KEY, ONCE)).toBe(false);
    expect(await isRateLimited("auth:other@example.com", ONCE)).toBe(false);
  });

  it("lets one of several requests at once through", async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, () => isRateLimited(KEY, ONCE))
    );

    expect(results.filter((limited) => !limited)).toHaveLength(1);
  });

  it("lets `limit` requests through in a window, then limits", async () => {
    const three = { limit: 3, windowSeconds: 60 };
    for (let i = 0; i < 3; i++) {
      expect(await isRateLimited(KEY, three)).toBe(false);
    }
    expect(await isRateLimited(KEY, three)).toBe(true);
  });

  it("lets exactly `limit` of many requests at once through", async () => {
    const results = await Promise.all(
      Array.from({ length: 20 }, () =>
        isRateLimited(KEY, { limit: 5, windowSeconds: 60 })
      )
    );

    expect(results.filter((limited) => !limited)).toHaveLength(5);
  });
});
