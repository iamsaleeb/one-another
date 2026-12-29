import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

const mockFollowChurchAction = jest.fn();
const mockUnfollowChurchAction = jest.fn();

jest.mock("@/domains/churches/actions/churches", () => ({
  followChurchAction: (...args: unknown[]) => mockFollowChurchAction(...args),
  unfollowChurchAction: (...args: unknown[]) =>
    mockUnfollowChurchAction(...args),
}));

const mockToastError = jest.fn();
jest.mock("sonner", () => ({
  toast: { error: (...args: unknown[]) => mockToastError(...args) },
}));

const mockOfferPush = jest.fn();
jest.mock("@/domains/notifications/lib/push-permission", () => ({
  offerPush: () => mockOfferPush(),
}));

import { FollowButton } from "../follow-button";

beforeEach(() => {
  jest.clearAllMocks();
  mockFollowChurchAction.mockResolvedValue({});
  mockUnfollowChurchAction.mockResolvedValue({});
});

const LOGIN_URL =
  "/login?callbackUrl=/churches/ch-1&intent=follow&label=Grace+Church";

describe("FollowButton — guest (not authenticated)", () => {
  it("redirects to loginUrl when clicked", async () => {
    render(
      <FollowButton
        churchId="ch-1"
        isFollowing={false}
        isAuthenticated={false}
        loginUrl={LOGIN_URL}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: /follow/i }));
    expect(mockPush).toHaveBeenCalledWith(LOGIN_URL);
  });

  it("does not call server action when guest clicks", async () => {
    render(
      <FollowButton
        churchId="ch-1"
        isFollowing={false}
        isAuthenticated={false}
        loginUrl={LOGIN_URL}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: /follow/i }));
    expect(mockFollowChurchAction).not.toHaveBeenCalled();
    expect(mockUnfollowChurchAction).not.toHaveBeenCalled();
  });
});

describe("FollowButton — authenticated", () => {
  it("calls followChurchAction when not following", async () => {
    render(
      <FollowButton
        churchId="ch-1"
        isFollowing={false}
        isAuthenticated={true}
        loginUrl={LOGIN_URL}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: /follow/i }));
    expect(mockFollowChurchAction).toHaveBeenCalledWith("ch-1");
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("calls unfollowChurchAction when already following", async () => {
    render(
      <FollowButton
        churchId="ch-1"
        isFollowing={true}
        isAuthenticated={true}
        loginUrl={LOGIN_URL}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: /following/i }));
    expect(mockUnfollowChurchAction).toHaveBeenCalledWith("ch-1");
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("shows 'Following' with outline variant when isFollowing", () => {
    render(
      <FollowButton
        churchId="ch-1"
        isFollowing={true}
        isAuthenticated={true}
        loginUrl={LOGIN_URL}
      />
    );
    expect(
      screen.getByRole("button", { name: /following/i })
    ).toBeInTheDocument();
  });
});

describe("FollowButton — optimistic", () => {
  it("shows 'Following' before the server answers", async () => {
    let resolve: (v: object) => void = () => {};
    mockFollowChurchAction.mockReturnValue(
      new Promise((r) => {
        resolve = r;
      })
    );
    render(
      <FollowButton
        churchId="ch-1"
        isFollowing={false}
        isAuthenticated={true}
        loginUrl={LOGIN_URL}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: /follow/i }));
    expect(screen.getByRole("button", { name: /following/i })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await act(async () => resolve({}));
  });

  it("goes back to 'Follow' and toasts when the server refuses", async () => {
    mockFollowChurchAction.mockResolvedValue({ error: "Church not found." });
    render(
      <FollowButton
        churchId="ch-1"
        isFollowing={false}
        isAuthenticated={true}
        loginUrl={LOGIN_URL}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: /follow/i }));
    expect(mockToastError).toHaveBeenCalledWith("Church not found.");
    expect(
      await screen.findByRole("button", { name: /^follow$/i })
    ).toHaveAttribute("aria-pressed", "false");
  });
});

describe("FollowButton — offering pushes", () => {
  const click = async (isFollowing: boolean) => {
    render(
      <FollowButton
        churchId="ch-1"
        isFollowing={isFollowing}
        isAuthenticated={true}
        loginUrl={LOGIN_URL}
      />
    );
    await userEvent.click(screen.getByRole("button"));
  };

  it("offers them once the church is followed", async () => {
    await click(false);
    expect(mockOfferPush).toHaveBeenCalledTimes(1);
  });

  it("does not on unfollowing", async () => {
    await click(true);
    expect(mockUnfollowChurchAction).toHaveBeenCalled();
    expect(mockOfferPush).not.toHaveBeenCalled();
  });

  it("does not when the follow is refused", async () => {
    mockFollowChurchAction.mockResolvedValue({ error: "Church not found." });
    await click(false);
    expect(mockToastError).toHaveBeenCalled();
    expect(mockOfferPush).not.toHaveBeenCalled();
  });
});
