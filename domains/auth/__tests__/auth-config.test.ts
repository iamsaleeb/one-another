/** @jest-environment node */
import { authConfig } from "@/auth.config";

type Params = Parameters<typeof authConfig.callbacks.authorized>[0];

const asGuest = (path: string) =>
  authConfig.callbacks.authorized({
    auth: null,
    request: { nextUrl: new URL(path, "https://app.test") },
  } as unknown as Params);

describe("pages open to guests", () => {
  it.each(["/", "/churches/c1", "/organisers/o1", "/series/s1", "/events/e1"])(
    "lets a guest see %s",
    (path) => {
      expect(asGuest(path)).toBe(true);
    }
  );

  it.each([
    "/organisers/o1/edit",
    "/organisers/o1/helpers",
    "/series/create",
    "/events/create",
    "/events/e1/responses",
  ])("sends a guest from %s to sign in", (path) => {
    const response = asGuest(path) as Response;
    expect(response.headers.get("location")).toBe(
      `https://app.test/login?callbackUrl=${encodeURIComponent(path)}`
    );
  });
});
