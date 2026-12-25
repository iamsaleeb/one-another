// Mocks must be declared before imports (jest.mock is hoisted)
jest.mock("@/auth", () => ({
  signIn: jest.fn(),
  signOut: jest.fn(),
  auth: jest.fn(),
}));

jest.mock("next-auth", () => {
  class AuthError extends Error {
    type: string;
    constructor(type: string, options?: unknown) {
      super(type);
      this.type = type;
      this.name = "AuthError";
      void options;
    }
  }
  return { AuthError };
});

jest.mock("@/lib/db", () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
      delete: jest.fn(),
    },
    pushToken: { deleteMany: jest.fn() },
    church: { findMany: jest.fn().mockResolvedValue([]) },
    $transaction: jest.fn(),
  },
}));

const mockAfterCommit = jest.fn();
jest.mock("@/domains/events/lifecycle", () => ({
  accountDeleted: jest.fn(async () => mockAfterCommit),
}));

jest.mock("next/headers", () => ({
  headers: jest.fn(),
  cookies: jest.fn(),
}));

jest.mock("@/domains/upload/lib/delete-user-uploads", () => ({
  deleteUserUploads: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("@/domains/auth/email/otp", () => ({
  codeIdentifier: jest.requireActual("@/domains/auth/email/otp").codeIdentifier,
  generateOtp: jest.fn(),
  storeOtp: jest.fn(),
  verifyOtp: jest.fn(),
}));

jest.mock("@/domains/auth/lib/rate-limit", () => ({
  ...jest.requireActual("@/domains/auth/lib/rate-limit"),
  isRateLimited: jest.fn(),
}));

jest.mock("@/domains/auth/email/send-login-otp", () => ({
  sendLoginOtp: jest.fn(),
}));

import {
  requestOtpAction,
  verifyOtpAction,
  signOutAction,
  deleteAccountAction,
} from "@/domains/auth/actions/auth";
import { signIn, signOut, auth } from "@/auth";
import { AuthError } from "next-auth";
import { prisma } from "@/lib/db";
import { generateOtp, storeOtp, verifyOtp } from "@/domains/auth/email/otp";
import { isRateLimited, SIGN_IN_LIMITS } from "@/domains/auth/lib/rate-limit";
import { sendLoginOtp } from "@/domains/auth/email/send-login-otp";
import { accountDeleted } from "@/domains/events/lifecycle";
import { deleteUserUploads } from "@/domains/upload/lib/delete-user-uploads";
import { cookies, headers } from "next/headers";

const mockHeaders = headers as jest.Mock;
const mockCookies = cookies as jest.Mock;
const mockSetCookie = jest.fn();
const COOKIE = "sign-in-request";
const REQUEST_ID = "0b0e7a52-6f0c-4c53-9d3a-0c7f3d0f7a11";

// The sign-in request the browser holds, if it has made one.
function browserHolds(id: string | undefined) {
  mockCookies.mockResolvedValue({
    get: (name: string) => (name === COOKIE && id ? { value: id } : undefined),
    set: mockSetCookie,
  });
}

const storedFor = (email: string) =>
  expect.stringMatching(new RegExp(`^auth:${email}:[0-9a-f-]{36}$`));

const mockSignIn = signIn as jest.Mock;
const mockSignOut = signOut as jest.Mock;
const mockAuth = auth as jest.Mock;
const mockUpsert = prisma.user.upsert as jest.Mock;
const mockDelete = prisma.user.delete as jest.Mock;
const mockGenerateOtp = generateOtp as jest.Mock;
const mockStoreOtp = storeOtp as jest.Mock;
const mockVerifyOtp = verifyOtp as jest.Mock;
const mockIsRateLimited = isRateLimited as jest.Mock;
const mockSendLoginOtp = sendLoginOtp as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockGenerateOtp.mockReturnValue("123456");
  mockStoreOtp.mockResolvedValue(undefined);
  mockSendLoginOtp.mockResolvedValue(undefined);
  mockVerifyOtp.mockResolvedValue(false);
  mockIsRateLimited.mockResolvedValue(false);
  mockHeaders.mockResolvedValue(new Headers());
  browserHolds(REQUEST_ID);
});

// ─────────────────────────────────────────────────────────────────────────────
// requestOtpAction
// ─────────────────────────────────────────────────────────────────────────────
describe("requestOtpAction", () => {
  beforeEach(() => {
    process.env.VERCEL_ENV = "production";
    mockHeaders.mockResolvedValue(new Headers({ "x-real-ip": "1.2.3.4" }));
  });

  afterEach(() => {
    delete process.env.VERCEL_ENV;
    delete process.env.OTP_DEV_BYPASS;
  });

  it("returns fieldErrors for invalid email", async () => {
    const result = await requestOtpAction({ email: "not-an-email" });
    expect(result.fieldErrors?.email).toBeDefined();
    expect(mockStoreOtp).not.toHaveBeenCalled();
  });

  it.each([
    ["address", "auth:"],
    ["network", "ip:"],
    ["overall cap", "codes"],
  ])("refuses when the %s limit is hit", async (_label, prefix) => {
    mockIsRateLimited.mockImplementation(async (key: string) =>
      key.startsWith(prefix)
    );
    const result = await requestOtpAction({ email: "user@example.com" });
    expect(result.error).toMatch(/too many requests/i);
    expect(mockStoreOtp).not.toHaveBeenCalled();
    expect(mockSendLoginOtp).not.toHaveBeenCalled();
  });

  it("checks address, then network, then overall, under their limits", async () => {
    await requestOtpAction({ email: "user@example.com" });
    expect(mockIsRateLimited.mock.calls).toEqual([
      ["auth:user@example.com", SIGN_IN_LIMITS.codePerAddress],
      ["ip:1.2.3.4", SIGN_IN_LIMITS.codePerNetwork],
      ["codes", SIGN_IN_LIMITS.codesOverall],
    ]);
  });

  it("stops at the first limit hit, leaving the wider ones untouched", async () => {
    mockIsRateLimited.mockResolvedValueOnce(true);
    await requestOtpAction({ email: "user@example.com" });
    expect(mockIsRateLimited).toHaveBeenCalledTimes(1);
  });

  it("doesn't trust x-forwarded-for: without x-real-ip there's no network limit", async () => {
    mockHeaders.mockResolvedValue(
      new Headers({ "x-forwarded-for": "5.6.7.8, 10.0.0.1" })
    );
    await requestOtpAction({ email: "user@example.com" });
    expect(mockIsRateLimited.mock.calls.map(([key]) => key)).toEqual([
      "auth:user@example.com",
      "codes",
    ]);
  });

  it("makes no account: that happens on sign-in", async () => {
    await requestOtpAction({ email: "new@example.com" });
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  it("trims and lowercases the email, so one address is one account", async () => {
    await requestOtpAction({ email: "  New@Example.COM " });
    expect(mockStoreOtp).toHaveBeenCalledWith(
      storedFor("new@example.com"),
      "123456"
    );
  });

  it("ties the code to a new id only this browser is given", async () => {
    await requestOtpAction({ email: "user@example.com" });

    const [name, id, options] = mockSetCookie.mock.calls[0];
    expect(name).toBe(COOKIE);
    expect(id).not.toBe(REQUEST_ID);
    expect(options).toMatchObject({ httpOnly: true, sameSite: "lax" });
    expect(mockStoreOtp).toHaveBeenCalledWith(
      `auth:user@example.com:${id}`,
      "123456"
    );
  });

  it.each([
    ["https", true],
    ["http", false],
  ])("over %s, sets the cookie with secure %s", async (proto, secure) => {
    mockHeaders.mockResolvedValue(new Headers({ "x-forwarded-proto": proto }));
    await requestOtpAction({ email: "user@example.com" });
    expect(mockSetCookie.mock.calls[0][2]).toMatchObject({ secure });
  });

  it("keeps the browser's earlier code when refused another", async () => {
    mockIsRateLimited.mockResolvedValue(true);
    await requestOtpAction({ email: "user@example.com" });
    expect(mockSetCookie).not.toHaveBeenCalled();
  });

  it("counts a whole IPv6 network as one", async () => {
    mockHeaders.mockResolvedValue(
      new Headers({ "x-real-ip": "2001:db8:1:2::1" })
    );
    await requestOtpAction({ email: "user@example.com" });
    expect(mockIsRateLimited).toHaveBeenCalledWith(
      "ip:2001:db8:1:2::/64",
      SIGN_IN_LIMITS.codePerNetwork
    );
  });

  it("sends login OTP email", async () => {
    await requestOtpAction({ email: "user@example.com" });
    expect(mockSendLoginOtp).toHaveBeenCalledWith("user@example.com", "123456");
  });

  it("returns {} on success", async () => {
    const result = await requestOtpAction({ email: "user@example.com" });
    expect(result).toEqual({});
  });

  it("says so when the email can't be sent", async () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    const failure = new Error("SMTP error");
    mockSendLoginOtp.mockRejectedValue(failure);
    const result = await requestOtpAction({ email: "user@example.com" });
    expect(result.error).toMatch(/couldn't send your code/i);
    expect(error).toHaveBeenCalledWith("Failed to send OTP email:", failure);
  });

  describe("dev code", () => {
    it.each([
      ["a preview that asks for it", "preview", "true"],
      ["a local build that asks for it", undefined, "true"],
    ])("stores 00000000 and skips email for %s", async (_label, env, flag) => {
      if (env !== undefined) process.env.VERCEL_ENV = env;
      else delete process.env.VERCEL_ENV;
      process.env.OTP_DEV_BYPASS = flag;

      const result = await requestOtpAction({ email: "user@example.com" });

      expect(mockGenerateOtp).not.toHaveBeenCalled();
      expect(mockStoreOtp).toHaveBeenCalledWith(
        storedFor("user@example.com"),
        "00000000"
      );
      expect(mockSendLoginOtp).not.toHaveBeenCalled();
      expect(result).toEqual({ devCode: "00000000" });
    });

    it("isn't rate limited, as no email is sent", async () => {
      process.env.VERCEL_ENV = "preview";
      process.env.OTP_DEV_BYPASS = "true";
      mockIsRateLimited.mockResolvedValue(true);

      const result = await requestOtpAction({ email: "user@example.com" });

      expect(result).toEqual({ devCode: "00000000" });
    });

    it("leaves production rate limited, even when asked for", async () => {
      process.env.VERCEL_ENV = "production";
      process.env.OTP_DEV_BYPASS = "true";
      mockIsRateLimited.mockResolvedValue(true);

      const result = await requestOtpAction({ email: "user@example.com" });

      expect(result.error).toMatch(/too many requests/i);
      expect(mockStoreOtp).not.toHaveBeenCalled();
    });

    it.each([
      ["production, even when asked for", "production", "true"],
      ["a preview that doesn't ask for it", "preview", undefined],
    ])("sends a real code in %s", async (_label, env, flag) => {
      process.env.VERCEL_ENV = env;
      if (flag !== undefined) process.env.OTP_DEV_BYPASS = flag;

      await requestOtpAction({ email: "user@example.com" });

      expect(mockGenerateOtp).toHaveBeenCalled();
      expect(mockSendLoginOtp).toHaveBeenCalled();
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// verifyOtpAction
// ─────────────────────────────────────────────────────────────────────────────
describe("verifyOtpAction", () => {
  it("returns error for invalid email", async () => {
    const result = await verifyOtpAction("not-an-email", "123456");
    expect(result.error).toBeDefined();
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it.each([
    ["never asked for a code", undefined],
    ["sends something else in its place", "not-one-of-ours"],
  ])("asks for a new code when the browser %s", async (_label, id) => {
    browserHolds(id);
    const result = await verifyOtpAction("user@example.com", "12345678");
    expect(result.error).toMatch(/request a new code/i);
    expect(mockIsRateLimited).not.toHaveBeenCalled();
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it("returns rate limit error when rate-limited", async () => {
    mockIsRateLimited.mockResolvedValue(true);
    const result = await verifyOtpAction("user@example.com", "000000");
    expect(result.error).toMatch(/too many requests/i);
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it("calls signIn with redirectTo / when no callbackUrl provided", async () => {
    mockSignIn.mockImplementation(() => {
      throw Object.assign(new Error("NEXT_REDIRECT"), {
        digest: "NEXT_REDIRECT",
      });
    });
    try {
      await verifyOtpAction("user@example.com", "123456");
    } catch {}
    expect(mockSignIn).toHaveBeenCalledWith("otp", {
      email: "user@example.com",
      otp: "123456",
      redirectTo: "/",
    });
  });

  it("signs in with the lowercased email", async () => {
    mockSignIn.mockImplementation(() => {
      throw Object.assign(new Error("NEXT_REDIRECT"), {
        digest: "NEXT_REDIRECT",
      });
    });
    try {
      await verifyOtpAction("User@Example.com", "123456");
    } catch {}
    expect(mockIsRateLimited).toHaveBeenCalledWith(
      `verify:${REQUEST_ID}`,
      SIGN_IN_LIMITS.checkPerBrowser
    );
    expect(mockSignIn).toHaveBeenCalledWith(
      "otp",
      expect.objectContaining({ email: "user@example.com" })
    );
  });

  it("calls signIn with provided callbackUrl as redirectTo", async () => {
    mockSignIn.mockImplementation(() => {
      throw Object.assign(new Error("NEXT_REDIRECT"), {
        digest: "NEXT_REDIRECT",
      });
    });
    try {
      await verifyOtpAction("user@example.com", "123456", "/events/abc123");
    } catch {}
    expect(mockSignIn).toHaveBeenCalledWith("otp", {
      email: "user@example.com",
      otp: "123456",
      redirectTo: "/events/abc123",
    });
  });

  it.each(["https://evil.com", "//evil.com", "/\\evil.com"])(
    "redirects home instead of to off-site callbackUrl %s",
    async (callbackUrl) => {
      mockSignIn.mockImplementation(() => {
        throw Object.assign(new Error("NEXT_REDIRECT"), {
          digest: "NEXT_REDIRECT",
        });
      });
      try {
        await verifyOtpAction("user@example.com", "123456", callbackUrl);
      } catch {}
      expect(mockSignIn).toHaveBeenCalledWith(
        "otp",
        expect.objectContaining({ redirectTo: "/" })
      );
    }
  );

  it("re-throws NEXT_REDIRECT", async () => {
    const redirectError = Object.assign(new Error("NEXT_REDIRECT"), {
      digest: "NEXT_REDIRECT",
    });
    mockSignIn.mockRejectedValue(redirectError);
    await expect(verifyOtpAction("user@example.com", "123456")).rejects.toThrow(
      "NEXT_REDIRECT"
    );
  });

  it("returns error for AuthError (invalid OTP)", async () => {
    mockSignIn.mockRejectedValue(new AuthError("CredentialsSignin"));
    const result = await verifyOtpAction("user@example.com", "000000");
    expect(result.error).toBeDefined();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// signOutAction
// ─────────────────────────────────────────────────────────────────────────────
describe("signOutAction", () => {
  it("calls signOut with /login redirect", async () => {
    mockSignOut.mockImplementation(() => {
      throw Object.assign(new Error("NEXT_REDIRECT"), {
        digest: "NEXT_REDIRECT",
      });
    });
    try {
      await signOutAction();
    } catch {}
    expect(mockSignOut).toHaveBeenCalledWith({ redirectTo: "/login" });
  });

  it("withdraws this device's push token for the signed-in user", async () => {
    mockAuth.mockResolvedValue({ user: { id: "u1" } });
    mockSignOut.mockResolvedValue(undefined);
    await signOutAction("device-token");
    expect(prisma.pushToken.deleteMany).toHaveBeenCalledWith({
      where: { token: "device-token", userId: "u1" },
    });
    expect(mockSignOut).toHaveBeenCalledWith({ redirectTo: "/login" });
  });

  it("touches no token without one", async () => {
    mockAuth.mockResolvedValue({ user: { id: "u1" } });
    mockSignOut.mockResolvedValue(undefined);
    await signOutAction();
    expect(prisma.pushToken.deleteMany).not.toHaveBeenCalled();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// deleteAccountAction
// ─────────────────────────────────────────────────────────────────────────────
describe("deleteAccountAction", () => {
  beforeEach(() => {
    (prisma.$transaction as jest.Mock).mockImplementation(
      (fn: (tx: typeof prisma) => unknown) => fn(prisma)
    );
  });

  it("refreshes the Events they had registered for once deleted", async () => {
    mockAuth.mockResolvedValue({ user: { id: "u1" } });
    mockDelete.mockImplementation(async () => {
      expect(mockAfterCommit).not.toHaveBeenCalled();
    });
    mockSignOut.mockResolvedValue(undefined);
    await deleteAccountAction();
    expect(accountDeleted).toHaveBeenCalledWith(prisma, "u1");
    expect(mockAfterCommit).toHaveBeenCalledTimes(1);
  });

  it("calls signOut when not authenticated", async () => {
    mockAuth.mockResolvedValue(null);
    mockSignOut.mockResolvedValue(undefined);
    await deleteAccountAction();
    expect(mockDelete).not.toHaveBeenCalled();
    expect(mockSignOut).toHaveBeenCalledWith({ redirectTo: "/login" });
  });

  it("deletes user and calls signOut when authenticated", async () => {
    mockAuth.mockResolvedValue({ user: { id: "u1" } });
    mockDelete.mockResolvedValue({});
    mockSignOut.mockImplementation(() => {
      throw Object.assign(new Error("NEXT_REDIRECT"), {
        digest: "NEXT_REDIRECT",
      });
    });
    try {
      await deleteAccountAction();
    } catch {}
    expect(mockDelete).toHaveBeenCalledWith({ where: { id: "u1" } });
    expect(deleteUserUploads).toHaveBeenCalledWith("u1");
    expect(mockSignOut).toHaveBeenCalledWith({ redirectTo: "/login" });
  });

  it("refuses while the user is a Church's only admin", async () => {
    mockAuth.mockResolvedValue({ user: { id: "u1" } });
    (prisma.church.findMany as jest.Mock).mockResolvedValueOnce([
      { name: "St Mark" },
    ]);
    const result = await deleteAccountAction();
    expect(result.error).toMatch(/only admin of St Mark/);
    expect(mockDelete).not.toHaveBeenCalled();
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it("still signs out when blob cleanup fails", async () => {
    mockAuth.mockResolvedValue({ user: { id: "u1" } });
    mockDelete.mockResolvedValue({});
    mockSignOut.mockResolvedValue(undefined);
    (deleteUserUploads as jest.Mock).mockRejectedValueOnce(new Error("down"));
    jest.spyOn(console, "error").mockImplementation(() => {});
    await deleteAccountAction();
    expect(mockDelete).toHaveBeenCalled();
    expect(mockSignOut).toHaveBeenCalledWith({ redirectTo: "/login" });
  });
});
