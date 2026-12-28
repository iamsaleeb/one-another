import type React from "react";
import { Activity } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockRequestOtpAction = jest.fn();
const mockVerifyOtpAction = jest.fn();
const mockRouterPush = jest.fn();
// What the code form's own submit rejected with. In the app the router picks up
// a redirect from there; a test has to take each one it expects.
const mockSubmitFailures: unknown[] = [];

jest.mock("next/navigation", () => ({
  ...jest.requireActual("next/navigation"),
  useRouter: () => ({ push: mockRouterPush }),
  useSearchParams: () => new URLSearchParams(),
}));

jest.mock("@/domains/auth/actions/auth", () => ({
  requestOtpAction: (...args: unknown[]) => mockRequestOtpAction(...args),
  verifyOtpAction: (...args: unknown[]) => mockVerifyOtpAction(...args),
}));

jest.mock("next/link", () => {
  const MockLink = ({
    href,
    children,
  }: {
    href: string;
    children: React.ReactNode;
  }) => <a href={href}>{children}</a>;
  MockLink.displayName = "MockLink";
  return MockLink;
});

jest.mock("@/components/ui/input-otp", () => ({
  InputOTP: ({
    value,
    onChange,
    onComplete,
    maxLength,
    disabled,
  }: {
    value: string;
    onChange: (v: string) => void;
    onComplete?: () => Promise<void>;
    maxLength: number;
    disabled?: boolean;
  }) => (
    <input
      data-testid="otp-input"
      value={value}
      maxLength={maxLength}
      disabled={disabled}
      onChange={(e) => {
        onChange(e.target.value);
        if (e.target.value.length === maxLength && onComplete) {
          onComplete().catch((error) => mockSubmitFailures.push(error));
        }
      }}
    />
  ),
  InputOTPGroup: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  InputOTPSeparator: () => <span aria-hidden>-</span>,
  InputOTPSlot: () => null,
}));

jest.mock("input-otp", () => ({
  REGEXP_ONLY_DIGITS: /^\d*$/,
}));

import { UnifiedAuthForm } from "@/domains/auth/components/unified-auth-form";

const { redirect } = jest.requireActual<{ redirect: (url: string) => never }>(
  "next/navigation"
);

// An accepted code: the action redirects, and Next rejects its promise with
// the redirect error.
function redirectError(): unknown {
  try {
    redirect("/");
  } catch (error) {
    return error;
  }
  throw new Error("redirect() didn't throw");
}

async function expectSubmitFailure(error: unknown) {
  await waitFor(() => expect(mockSubmitFailures).toEqual([error]));
  mockSubmitFailures.length = 0;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockRequestOtpAction.mockResolvedValue({});
  mockVerifyOtpAction.mockResolvedValue({});
});

afterEach(() => {
  expect(mockSubmitFailures).toEqual([]);
});

describe("UnifiedAuthForm — email step", () => {
  it("renders email input and Continue button", () => {
    render(<UnifiedAuthForm />);
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /continue/i })
    ).toBeInTheDocument();
  });

  it("renders terms and privacy links", () => {
    render(<UnifiedAuthForm />);
    expect(
      screen.getByRole("link", { name: /terms of service/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /privacy policy/i })
    ).toBeInTheDocument();
  });

  it("calls requestOtpAction with email on submit", async () => {
    render(<UnifiedAuthForm />);
    await userEvent.type(screen.getByLabelText(/email/i), "user@example.com");
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));
    await waitFor(() => {
      expect(mockRequestOtpAction).toHaveBeenCalledWith({
        email: "user@example.com",
      });
    });
  });

  it("shows OTP step after successful email submit", async () => {
    render(<UnifiedAuthForm />);
    await userEvent.type(screen.getByLabelText(/email/i), "user@example.com");
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));
    await waitFor(() => {
      expect(screen.getByText(/check your email/i)).toBeInTheDocument();
    });
  });

  it("shows error alert when requestOtpAction returns error", async () => {
    mockRequestOtpAction.mockResolvedValue({ error: "Too many requests" });
    render(<UnifiedAuthForm />);
    await userEvent.type(screen.getByLabelText(/email/i), "user@example.com");
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));
    await waitFor(() => {
      expect(screen.getByText("Too many requests")).toBeInTheDocument();
    });
  });
});

describe("UnifiedAuthForm — OTP step", () => {
  async function navigateToOtpStep(
    props: React.ComponentProps<typeof UnifiedAuthForm> = {}
  ) {
    render(<UnifiedAuthForm {...props} />);
    await userEvent.type(screen.getByLabelText(/email/i), "user@example.com");
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));
    await waitFor(() => screen.getByText(/check your email/i));
  }

  it("shows the email address in the OTP step description", async () => {
    await navigateToOtpStep();
    expect(screen.getByText("user@example.com")).toBeInTheDocument();
  });

  it("renders Verify button and resend link", async () => {
    await navigateToOtpStep();
    expect(screen.getByRole("button", { name: /verify/i })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /resend in/i })
    ).toBeInTheDocument();
  });

  it("renders Use a different email back button", async () => {
    await navigateToOtpStep();
    expect(
      screen.getByRole("button", { name: /use a different email/i })
    ).toBeInTheDocument();
  });

  it("returns to email step when back button clicked", async () => {
    await navigateToOtpStep();
    await userEvent.click(
      screen.getByRole("button", { name: /use a different email/i })
    );
    await waitFor(() => {
      expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    });
  });

  it("calls router.push('/') on successful OTP verify", async () => {
    await navigateToOtpStep();
    await userEvent.type(screen.getByTestId("otp-input"), "12345678");
    await waitFor(() => {
      expect(mockVerifyOtpAction).toHaveBeenCalledWith(
        "user@example.com",
        "12345678",
        "/"
      );
      expect(mockRouterPush).toHaveBeenCalledWith("/");
    });
  });

  it("passes callbackUrl to verifyOtpAction and router.push when valid", async () => {
    await navigateToOtpStep({ callbackUrl: "/events/123" });
    await userEvent.type(screen.getByTestId("otp-input"), "12345678");
    await waitFor(() => {
      expect(mockVerifyOtpAction).toHaveBeenCalledWith(
        "user@example.com",
        "12345678",
        "/events/123"
      );
      expect(mockRouterPush).toHaveBeenCalledWith("/events/123");
    });
  });

  it.each(["https://evil.com", "/\\evil.com"])(
    "falls back to '/' for unsafe callbackUrl %s",
    async (callbackUrl) => {
      await navigateToOtpStep({ callbackUrl });
      await userEvent.type(screen.getByTestId("otp-input"), "12345678");
      await waitFor(() => {
        expect(mockVerifyOtpAction).toHaveBeenCalledWith(
          "user@example.com",
          "12345678",
          "/"
        );
        expect(mockRouterPush).toHaveBeenCalledWith("/");
      });
    }
  );

  it("does not call router.push on verify error", async () => {
    mockVerifyOtpAction.mockResolvedValue({ error: "Invalid code" });
    await navigateToOtpStep();
    await userEvent.type(screen.getByTestId("otp-input"), "00000000");
    await waitFor(() => {
      expect(screen.getByText("Invalid code")).toBeInTheDocument();
    });
    expect(mockRouterPush).not.toHaveBeenCalled();
  });

  it("signs in once when Verify is tapped while the code submits itself", async () => {
    let finish: (result: object) => void = () => {};
    mockVerifyOtpAction.mockReturnValue(
      new Promise((resolve) => (finish = resolve))
    );
    await navigateToOtpStep();
    await userEvent.type(screen.getByTestId("otp-input"), "12345678");
    await waitFor(() => expect(mockVerifyOtpAction).toHaveBeenCalledTimes(1));

    await userEvent.click(screen.getByRole("button", { name: /verif/i }));
    finish({});

    await waitFor(() => expect(mockRouterPush).toHaveBeenCalledWith("/"));
    expect(mockVerifyOtpAction).toHaveBeenCalledTimes(1);
  });

  it("stays busy while an accepted code redirects", async () => {
    const accepted = redirectError();
    mockVerifyOtpAction.mockRejectedValueOnce(accepted);
    await navigateToOtpStep();
    await userEvent.type(screen.getByTestId("otp-input"), "12345678");
    await expectSubmitFailure(accepted);

    // Still on the page while the browser moves to the next one.
    const verify = screen.getByRole("button", { name: /verif/i });
    expect(verify).toHaveTextContent("Verifying...");
    expect(verify).toBeDisabled();
    expect(screen.getByTestId("otp-input")).toBeDisabled();
    // Submitted all the same. The form validates first, so wait for that.
    await act(async () => {
      fireEvent.submit(verify.closest("form") as HTMLFormElement);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(mockVerifyOtpAction).toHaveBeenCalledTimes(1);
  });

  it("can be used again after a request that fails", async () => {
    const failure = new TypeError("Failed to fetch");
    mockVerifyOtpAction.mockRejectedValueOnce(failure);
    await navigateToOtpStep();
    await userEvent.type(screen.getByTestId("otp-input"), "12345678");
    await expectSubmitFailure(failure);

    const verify = screen.getByRole("button", { name: /verif/i });
    expect(verify).toHaveTextContent(/^Verify$/);
    expect(verify).toBeEnabled();
    await userEvent.click(verify);

    await waitFor(() => expect(mockVerifyOtpAction).toHaveBeenCalledTimes(2));
  });

  it("lets a wrong code be tried again", async () => {
    mockVerifyOtpAction.mockResolvedValueOnce({ error: "Invalid code" });
    await navigateToOtpStep();
    await userEvent.type(screen.getByTestId("otp-input"), "00000000");
    await waitFor(() =>
      expect(screen.getByText("Invalid code")).toBeInTheDocument()
    );

    await userEvent.type(screen.getByTestId("otp-input"), "12345678");

    await waitFor(() => expect(mockVerifyOtpAction).toHaveBeenCalledTimes(2));
    expect(mockRouterPush).toHaveBeenCalledWith("/");
  });

  // As Next does with a page it navigates away from and back to.
  const page = (mode: "visible" | "hidden") => (
    <Activity mode={mode}>
      <UnifiedAuthForm />
    </Activity>
  );

  it("starts over once someone has signed in and the page comes back", async () => {
    const accepted = redirectError();
    mockVerifyOtpAction.mockRejectedValueOnce(accepted);
    const { rerender } = render(page("visible"));
    await userEvent.type(screen.getByLabelText(/email/i), "user@example.com");
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));
    await waitFor(() => screen.getByText(/check your email/i));
    await userEvent.type(screen.getByTestId("otp-input"), "12345678");
    await expectSubmitFailure(accepted);

    rerender(page("hidden"));
    rerender(page("visible"));

    expect(screen.queryByText(/user@example.com/)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toHaveValue("");

    // The next person starts with nothing typed, and can sign in.
    await userEvent.type(screen.getByLabelText(/email/i), "next@example.com");
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));
    await waitFor(() => screen.getByText("next@example.com"));
    expect(screen.getByTestId("otp-input")).toHaveValue("");
    await userEvent.type(screen.getByTestId("otp-input"), "87654321");
    await waitFor(() =>
      expect(mockVerifyOtpAction).toHaveBeenLastCalledWith(
        "next@example.com",
        "87654321",
        "/"
      )
    );
  });

  it("keeps the code step for someone who leaves before signing in", async () => {
    const { rerender } = render(page("visible"));
    await userEvent.type(screen.getByLabelText(/email/i), "user@example.com");
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));
    await waitFor(() => screen.getByText(/check your email/i));

    rerender(page("hidden"));
    rerender(page("visible"));

    expect(screen.getByText("user@example.com")).toBeInTheDocument();
    expect(screen.getByTestId("otp-input")).toBeEnabled();
  });

  it("shows the test code when the server says it takes one", async () => {
    mockRequestOtpAction.mockResolvedValue({ devCode: "00000000" });
    await navigateToOtpStep();
    expect(screen.getByText(/dev environment/i)).toBeInTheDocument();
    expect(screen.getByText("00000000")).toBeInTheDocument();
  });

  it("shows no test code when the server emailed a real one", async () => {
    await navigateToOtpStep();
    expect(screen.queryByText(/dev environment/i)).not.toBeInTheDocument();
  });
});
