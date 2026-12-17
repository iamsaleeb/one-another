import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AccessMenuTrigger } from "../access-menu-trigger";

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
});
