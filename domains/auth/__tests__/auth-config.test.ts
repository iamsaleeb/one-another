/** @jest-environment node */
import { authConfig } from "@/auth.config";

type Params = Parameters<typeof authConfig.callbacks.authorized>[0];

const asGuest = (path: string) =>
  authConfig.callbacks.authorized({
    auth: null,
    request: { nextUrl: new URL(path, "https://app.test") },
  } as unknown as Params);

// Chat apps fetch these as a guest. Next.js adds the ending to most.
describe("link preview images", () => {
  it.each([
    "/opengraph-image",
    "/events/e1/opengraph-image-ab12cd",
    "/events/e1/opengraph-image",
    "/series/s1/opengraph-image-ab12cd",
    "/organisers/o1/opengraph-image-ab12cd",
    "/churches/c1/opengraph-image-ab12cd",
  ])("gives anyone %s, onboarded or not", (path) => {
    expect(asGuest(path)).toBe(true);
    expect(
      authConfig.callbacks.authorized({
        auth: { user: { onboardingCompleted: false } },
        request: { nextUrl: new URL(path, "https://app.test") },
      } as unknown as Params)
    ).toBe(true);
  });
});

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
    "/events/e1/opengraph-image-ab12cd/edit",
    "/events/e1/opengraph-imagex",
    "/profile/opengraph-image",
  ])("sends a guest from %s to sign in", (path) => {
    const response = asGuest(path) as Response;
    expect(response.headers.get("location")).toBe(
      `https://app.test/login?callbackUrl=${encodeURIComponent(path)}`
    );
  });
});
