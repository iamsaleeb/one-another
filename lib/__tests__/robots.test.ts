import robots from "@/app/robots";

const env = { ...process.env };
afterEach(() => {
  process.env = { ...env };
});

it("blocks everything outside production", () => {
  delete process.env.VERCEL_ENV;
  expect(robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
});

it("lets production be crawled, except private pages, and names the sitemap", () => {
  process.env.VERCEL_ENV = "production";
  process.env.NEXT_PUBLIC_SITE_URL = "https://1another.app";
  const result = robots();
  expect(result.sitemap).toBe("https://1another.app/sitemap.xml");
  expect(result.rules).toEqual(
    expect.objectContaining({
      allow: "/",
      disallow: expect.arrayContaining(["/profile", "/*/edit", "/api/"]),
    })
  );
});
