import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { shareLink } from "../../lib/share-link";
import { ShareButton } from "../share-button";

jest.mock("../../lib/share-link", () => ({ shareLink: jest.fn() }));
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

beforeEach(() => jest.clearAllMocks());

async function share(result: Awaited<ReturnType<typeof shareLink>>) {
  jest.mocked(shareLink).mockResolvedValue(result);
  render(<ShareButton title="Youth Camp" path="/events/e1" />);
  await userEvent.click(screen.getByRole("button", { name: "Share" }));
}

it("shares the page's full address", async () => {
  await share("shared");
  expect(shareLink).toHaveBeenCalledWith({
    title: "Youth Camp",
    url: `${window.location.origin}/events/e1`,
  });
});

it("says when the link was copied", async () => {
  await share("copied");
  expect(toast.success).toHaveBeenCalledWith("Link copied");
});

it("says when the link couldn't be copied", async () => {
  await share("failed");
  expect(toast.error).toHaveBeenCalledWith("Couldn't copy the link");
});

it.each(["shared", "closed"] as const)("says nothing once %s", async (r) => {
  await share(r);
  expect(toast.success).not.toHaveBeenCalled();
  expect(toast.error).not.toHaveBeenCalled();
});
