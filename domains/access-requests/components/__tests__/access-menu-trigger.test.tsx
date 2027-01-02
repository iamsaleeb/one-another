import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AccessMenuTrigger } from "../access-menu-trigger";

jest.mock("@/domains/moderation/actions/reports", () => ({
  submitReportAction: jest.fn(),
}));
jest.mock("../my-request-drawer", () => ({ MyRequestDrawer: () => null }));

const props = {
  resourceType: "EVENT" as const,
  resourceId: "e1",
  resourceName: "Session 1",
  isAuthenticated: true,
  hasContributorAccess: false,
  myRequest: null,
  pendingCount: 0,
  isApprover: false,
};

async function openMenu() {
  await userEvent.click(screen.getByRole("button", { name: "More options" }));
}

describe("AccessMenuTrigger", () => {
  it("offers to help out", async () => {
    render(<AccessMenuTrigger {...props} />);
    await openMenu();
    expect(
      screen.getByRole("menuitem", { name: "Help out" })
    ).toBeInTheDocument();
  });

  it("does not offer it once the resource no longer takes Helpers", async () => {
    render(<AccessMenuTrigger {...props} takesHelpers={false} />);
    await openMenu();
    expect(
      screen.queryByRole("menuitem", { name: "Help out" })
    ).not.toBeInTheDocument();
  });

  it("lets anyone signed in report it", async () => {
    render(<AccessMenuTrigger {...props} />);
    await openMenu();
    await userEvent.click(screen.getByRole("menuitem", { name: "Report" }));
    expect(
      await screen.findByRole("dialog", { name: "Report" })
    ).toBeInTheDocument();
  });

  it("sends a guest to sign in first, and back here after", async () => {
    render(<AccessMenuTrigger {...props} isAuthenticated={false} />);
    await openMenu();
    expect(screen.getByRole("menuitem", { name: "Report" })).toHaveAttribute(
      "href",
      "/login?callbackUrl=%2Fevents%2Fe1"
    );
  });

  it("offers no report where there is nothing public to report", async () => {
    render(<AccessMenuTrigger {...props} canReport={false} />);
    await openMenu();
    expect(
      screen.queryByRole("menuitem", { name: "Report" })
    ).not.toBeInTheDocument();
  });

  it("leaves sharing to its own button", async () => {
    render(<AccessMenuTrigger {...props} />);
    await openMenu();
    expect(
      screen.queryByRole("menuitem", { name: "Share" })
    ).not.toBeInTheDocument();
  });

  // Such as someone who edits a draft but may not choose its people.
  it("shows no menu when there would be nothing in it", () => {
    render(
      <AccessMenuTrigger {...props} canReport={false} hasContributorAccess />
    );
    expect(
      screen.queryByRole("button", { name: "More options" })
    ).not.toBeInTheDocument();
  });
});
