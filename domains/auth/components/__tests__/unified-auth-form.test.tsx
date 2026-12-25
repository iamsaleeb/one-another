import React, { Activity } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockRequestOtpAction = jest.fn();
const mockVerifyOtpAction = jest.fn();
const mockRouterPush = jest.fn();

jest.mock("next/navigation", () => ({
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
    onComplete?: () => void;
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
          onComplete();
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

beforeEach(() => {
  jest.clearAllMocks();
  mockRequestOtpAction.mockResolvedValue({});
  mockVerifyOtpAction.mockResolvedValue({});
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
    await userEvent.type(screen.getByTestId("otp-input"), "123456");
    await waitFor(() => {
      expect(mockVerifyOtpAction).toHaveBeenCalledWith(
        "user@example.com",
        "123456",
        "/"
      );
      expect(mockRouterPush).toHaveBeenCalledWith("/");
    });
  });

  it("passes callbackUrl to verifyOtpAction and router.push when valid", async () => {
    await navigateToOtpStep({ callbackUrl: "/events/123" });
    await userEvent.type(screen.getByTestId("otp-input"), "123456");
    await waitFor(() => {
      expect(mockVerifyOtpAction).toHaveBeenCalledWith(
        "user@example.com",
        "123456",
        "/events/123"
      );
      expect(mockRouterPush).toHaveBeenCalledWith("/events/123");
    });
  });

  it.each(["https://evil.com", "/\\evil.com"])(
    "falls back to '/' for unsafe callbackUrl %s",
    async (callbackUrl) => {
      await navigateToOtpStep({ callbackUrl });
      await userEvent.type(screen.getByTestId("otp-input"), "123456");
      await waitFor(() => {
        expect(mockVerifyOtpAction).toHaveBeenCalledWith(
          "user@example.com",
          "123456",
          "/"
        );
        expect(mockRouterPush).toHaveBeenCalledWith("/");
      });
    }
  );

  it("does not call router.push on verify error", async () => {
    mockVerifyOtpAction.mockResolvedValue({ error: "Invalid code" });
    await navigateToOtpStep();
    await userEvent.type(screen.getByTestId("otp-input"), "000000");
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
    await userEvent.type(screen.getByTestId("otp-input"), "123456");
    await waitFor(() => expect(mockVerifyOtpAction).toHaveBeenCalledTimes(1));

    await userEvent.click(screen.getByRole("button", { name: /verif/i }));
    finish({});

    await waitFor(() => expect(mockRouterPush).toHaveBeenCalledWith("/"));
    expect(mockVerifyOtpAction).toHaveBeenCalledTimes(1);
  });

  it("signs in once when Verify is tapped as the redirect lands", async () => {
    await navigateToOtpStep();
    await userEvent.type(screen.getByTestId("otp-input"), "123456");
    await waitFor(() => expect(mockRouterPush).toHaveBeenCalledWith("/"));

    // Still on the page while the browser moves to the next one.
    await userEvent.click(screen.getByRole("button", { name: /verify/i }));

    expect(mockVerifyOtpAction).toHaveBeenCalledTimes(1);
  });

  it("lets a wrong code be tried again", async () => {
    mockVerifyOtpAction.mockResolvedValueOnce({ error: "Invalid code" });
    await navigateToOtpStep();
    await userEvent.type(screen.getByTestId("otp-input"), "000000");
    await waitFor(() =>
      expect(screen.getByText("Invalid code")).toBeInTheDocument()
    );

    await userEvent.type(screen.getByTestId("otp-input"), "123456");

    await waitFor(() => expect(mockVerifyOtpAction).toHaveBeenCalledTimes(2));
    expect(mockRouterPush).toHaveBeenCalledWith("/");
  });

  it("is ready again after the page was hidden and shown", async () => {
    // As Next does with a page it navigates away from and back to.
    const page = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <UnifiedAuthForm />
      </Activity>
    );
    const { rerender } = render(page("visible"));
    await userEvent.type(screen.getByLabelText(/email/i), "user@example.com");
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));
    await waitFor(() => screen.getByText(/check your email/i));
    await userEvent.type(screen.getByTestId("otp-input"), "123456");
    await waitFor(() => expect(mockRouterPush).toHaveBeenCalledWith("/"));

    rerender(page("hidden"));
    rerender(page("visible"));

    const verify = screen.getByRole("button", { name: /verif/i });
    expect(verify).toHaveTextContent(/^Verify$/);
    expect(verify).toBeEnabled();
  });

  it("shows the test code when the server says it takes one", async () => {
    mockRequestOtpAction.mockResolvedValue({ devCode: "000000" });
    await navigateToOtpStep();
    expect(screen.getByText(/dev environment/i)).toBeInTheDocument();
    expect(screen.getByText("000000")).toBeInTheDocument();
  });

  it("shows no test code when the server emailed a real one", async () => {
    await navigateToOtpStep();
    expect(screen.queryByText(/dev environment/i)).not.toBeInTheDocument();
  });
});
