import { render, screen } from "@testing-library/react";
import { BottomNav } from "@/components/bottom-nav";

jest.mock("next/navigation", () => ({
  usePathname: jest.fn(),
}));

import { usePathname } from "next/navigation";

const mockUsePathname = usePathname as jest.Mock;

describe("BottomNav", () => {
  beforeEach(() => {
    mockUsePathname.mockReturnValue("/");
  });

  it("renders all four navigation tabs when authenticated", () => {
    render(<BottomNav isAuthenticated={true} />);
    expect(screen.getByText("Home")).toBeInTheDocument();
    expect(screen.getByText("Churches")).toBeInTheDocument();
    expect(screen.getByText("My Events")).toBeInTheDocument();
  });

  it("renders only public tabs when not authenticated", () => {
    render(<BottomNav />);
    expect(screen.getByText("Home")).toBeInTheDocument();
    expect(screen.getByText("Churches")).toBeInTheDocument();
    expect(screen.queryByText("My Events")).not.toBeInTheDocument();
  });

  it("renders nav links with correct hrefs when authenticated", () => {
    render(<BottomNav isAuthenticated={true} />);
    const links = screen.getAllByRole("link");
    const hrefs = links.map((l) => l.getAttribute("href"));
    expect(hrefs).toContain("/");
    expect(hrefs).toContain("/churches");
    expect(hrefs).toContain("/my-events");
  });

  it("renders on the churches listing page", () => {
    mockUsePathname.mockReturnValue("/churches");
    render(<BottomNav />);
    expect(screen.getByText("Churches")).toBeInTheDocument();
  });

  it("renders on the my-events page", () => {
    mockUsePathname.mockReturnValue("/my-events");
    render(<BottomNav isAuthenticated={true} />);
    expect(screen.getByText("My Events")).toBeInTheDocument();
  });

  it("renders four tabs including Manage when canManage is true", () => {
    render(<BottomNav isAuthenticated={true} canManage={true} />);
    expect(screen.getByText("Home")).toBeInTheDocument();
    expect(screen.getByText("Churches")).toBeInTheDocument();
    expect(screen.getByText("My Events")).toBeInTheDocument();
    expect(screen.getByText("Manage")).toBeInTheDocument();
  });

  it("Manage tab links to /manage", () => {
    render(<BottomNav isAuthenticated={true} canManage={true} />);
    const links = screen.getAllByRole("link");
    const manageLink = links.find((l) => l.getAttribute("href") === "/manage");
    expect(manageLink).toBeDefined();
  });

  it("does not render Manage tab when canManage is false", () => {
    render(<BottomNav isAuthenticated={true} canManage={false} />);
    expect(screen.queryByText("Manage")).not.toBeInTheDocument();
  });

  it("renders five tabs including Manage and Admin when isAdmin is true", () => {
    render(<BottomNav isAuthenticated={true} isAdmin={true} />);
    expect(screen.getByText("Home")).toBeInTheDocument();
    expect(screen.getByText("Churches")).toBeInTheDocument();
    expect(screen.getByText("My Events")).toBeInTheDocument();
    expect(screen.getByText("Manage")).toBeInTheDocument();
    expect(screen.getByText("Admin")).toBeInTheDocument();
  });

  it("Admin tab links to /admin", () => {
    render(<BottomNav isAuthenticated={true} isAdmin={true} />);
    const links = screen.getAllByRole("link");
    const adminLink = links.find((l) => l.getAttribute("href") === "/admin");
    expect(adminLink).toBeDefined();
  });

  it("does not render Admin tab when isAdmin is false", () => {
    render(<BottomNav isAuthenticated={true} isAdmin={false} />);
    expect(screen.queryByText("Admin")).not.toBeInTheDocument();
  });

  it("shows both Manage and Admin tabs when isAdmin is true", () => {
    render(
      <BottomNav isAuthenticated={true} isAdmin={true} canManage={true} />
    );
    expect(screen.getByText("Admin")).toBeInTheDocument();
    expect(screen.getByText("Manage")).toBeInTheDocument();
  });
});

describe("BottomNav — Inbox dot", () => {
  it("shows the dot when there are unread notifications", () => {
    mockUsePathname.mockReturnValue("/");
    const { container } = render(
      <BottomNav isAuthenticated={true} unreadCount={2} />
    );
    expect(container.querySelector(".bg-destructive")).not.toBeNull();
  });

  it("hides the dot on the Inbox, which marks everything read", () => {
    mockUsePathname.mockReturnValue("/inbox");
    const { container } = render(
      <BottomNav isAuthenticated={true} unreadCount={2} />
    );
    expect(container.querySelector(".bg-destructive")).toBeNull();
  });
});
