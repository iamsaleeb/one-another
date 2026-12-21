import { startTransition } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MotionGlobalConfig } from "motion/react";
import { BottomNav } from "@/components/bottom-nav";
import {
  InboxReadProvider,
  useInboxRead,
} from "@/domains/notifications/components/inbox-read-provider";

jest.mock("next/navigation", () => ({
  usePathname: jest.fn(),
}));

// Link without the router: a click reports the navigation and goes nowhere, as
// while a screen loads.
jest.mock("next/link", () => ({
  __esModule: true,
  default: ({
    onNavigate,
    transitionTypes: _transitionTypes,
    onClick,
    ...props
  }: React.ComponentProps<"a"> & {
    onNavigate?: () => void;
    transitionTypes?: string[];
  }) => (
    <a
      {...props}
      onClick={(e) => {
        onClick?.(e);
        e.preventDefault();
        onNavigate?.();
      }}
    />
  ),
}));

import { usePathname } from "next/navigation";

const mockUsePathname = usePathname as jest.Mock;

beforeAll(() => {
  MotionGlobalConfig.skipAnimations = true;
});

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

  it("shows a manager five tabs", () => {
    render(<BottomNav isAuthenticated={true} canManage={true} />);
    expect(screen.getAllByRole("link")).toHaveLength(5);
  });

  it.each(["/manage", "/manage/events", "/manage/churches"])(
    "highlights Manage on %s",
    (pathname) => {
      mockUsePathname.mockReturnValue(pathname);
      render(<BottomNav isAuthenticated={true} canManage={true} />);
      expect(screen.getByText("Manage").closest("a")).toHaveClass(
        "text-primary"
      );
    }
  );

  it("marks a tapped tab at once, then follows the route", async () => {
    const { container, rerender } = render(<BottomNav />);
    const oneHighlight = () =>
      waitFor(() =>
        expect(
          container.querySelectorAll('[data-slot="motion-highlight"]')
        ).toHaveLength(1)
      );
    const home = screen.getByRole("link", { name: "Home" });
    const churches = screen.getByRole("link", { name: "Churches" });
    expect(home).toHaveAttribute("aria-current", "page");

    await userEvent.click(churches);
    expect(churches).toHaveAttribute("aria-current", "page");
    expect(home).not.toHaveAttribute("aria-current");
    await oneHighlight();

    // The screen opens, then Home does without a tap, as on going back.
    mockUsePathname.mockReturnValue("/churches");
    rerender(<BottomNav />);
    mockUsePathname.mockReturnValue("/");
    rerender(<BottomNav />);
    expect(home).toHaveAttribute("aria-current", "page");
    expect(churches).not.toHaveAttribute("aria-current");
    await oneHighlight();
  });

  it("does not highlight Manage on a lookalike path", () => {
    mockUsePathname.mockReturnValue("/manager");
    render(<BottomNav isAuthenticated={true} canManage={true} />);
    expect(screen.getByText("Manage").closest("a")).not.toHaveClass(
      "text-primary"
    );
  });
});

function MarkAllRead({ until }: { until: Promise<void> }) {
  const { showAllRead } = useInboxRead();
  return (
    <button
      onClick={() =>
        startTransition(async () => {
          showAllRead();
          await until;
        })
      }
    >
      mark read
    </button>
  );
}

describe("BottomNav — Inbox dot", () => {
  it("shows the dot when there are unread notifications", () => {
    render(<BottomNav isAuthenticated={true} unreadCount={2} />);
    expect(
      screen.getByRole("link", { name: "Inbox, unread" })
    ).toBeInTheDocument();
  });

  it("hides the dot while the Inbox marks everything read, and brings it back if that fails", async () => {
    let finish: () => void = () => {};
    const until = new Promise<void>((r) => {
      finish = r;
    });
    render(
      <InboxReadProvider>
        <BottomNav isAuthenticated={true} unreadCount={2} />
        <MarkAllRead until={until} />
      </InboxReadProvider>
    );

    await userEvent.click(screen.getByRole("button", { name: "mark read" }));
    expect(screen.getByRole("link", { name: "Inbox" })).toBeInTheDocument();

    // The server's count never changed, so the dot returns.
    await act(async () => finish());
    expect(
      screen.getByRole("link", { name: "Inbox, unread" })
    ).toBeInTheDocument();
  });
});

describe("BottomNav — Manage dot", () => {
  it("shows the dot when something on the hub needs attention", () => {
    render(<BottomNav isAuthenticated canManage needsAttention />);
    expect(
      screen.getByRole("link", { name: "Manage, needs attention" })
    ).toBeInTheDocument();
  });

  it("shows no dot otherwise", () => {
    render(<BottomNav isAuthenticated canManage />);
    expect(screen.getByRole("link", { name: "Manage" })).toBeInTheDocument();
  });
});
