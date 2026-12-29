import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

const mockFollow = jest.fn();
const mockUnfollow = jest.fn();
jest.mock("@/domains/series/actions/series", () => ({
  followSeriesAction: (...args: unknown[]) => mockFollow(...args),
  unfollowSeriesAction: (...args: unknown[]) => mockUnfollow(...args),
}));

const mockToastError = jest.fn();
jest.mock("sonner", () => ({
  toast: { error: (...args: unknown[]) => mockToastError(...args) },
}));

const mockOfferPush = jest.fn();
jest.mock("@/domains/notifications/lib/push-permission", () => ({
  offerPush: () => mockOfferPush(),
}));

// Its rolling digits, as plain text.
jest.mock("@animate-ui/react/primitives/texts/sliding-number", () => ({
  SlidingNumber: ({ number }: { number: number }) => number,
}));

import { FollowSeriesButton } from "../follow-series-button";

const renderButton = (props = {}) =>
  render(
    <FollowSeriesButton
      seriesId="s1"
      seriesName="Bible Study"
      isFollowing={false}
      followerCount={3}
      isAuthenticated
      {...props}
    />
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockFollow.mockResolvedValue({});
  mockUnfollow.mockResolvedValue({});
});

describe("FollowSeriesButton", () => {
  it("offers pushes once the series is saved", async () => {
    renderButton();

    await userEvent.click(screen.getByRole("button", { name: "Save series" }));

    expect(mockFollow).toHaveBeenCalledWith("s1");
    await waitFor(() => expect(mockOfferPush).toHaveBeenCalledTimes(1));
  });

  it("offers nothing when the save is refused", async () => {
    mockFollow.mockResolvedValue({ error: "Series not found." });
    renderButton();

    await userEvent.click(screen.getByRole("button", { name: "Save series" }));

    await waitFor(() =>
      expect(mockToastError).toHaveBeenCalledWith("Series not found.")
    );
    expect(mockOfferPush).not.toHaveBeenCalled();
  });

  it("offers nothing when it is no longer saved", async () => {
    renderButton({ isFollowing: true });

    await userEvent.click(screen.getByRole("button", { name: "Saved" }));

    expect(mockUnfollow).toHaveBeenCalledWith("s1");
    expect(mockOfferPush).not.toHaveBeenCalled();
  });

  it("sends a guest to sign in", async () => {
    renderButton({ isAuthenticated: false });

    await userEvent.click(screen.getByRole("button", { name: "Save series" }));

    expect(mockPush).toHaveBeenCalledWith(
      expect.stringContaining("/login?callbackUrl=/series/s1")
    );
    expect(mockOfferPush).not.toHaveBeenCalled();
  });
});
