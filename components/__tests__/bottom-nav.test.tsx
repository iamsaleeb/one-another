import { startTransition } from "react";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BottomNav } from "@/components/bottom-nav";
import {
  InboxReadProvider,
  useInboxRead,
} from "@/domains/notifications/components/inbox-read-provider";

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

  it("never shows a separate Admin tab", () => {
    render(<BottomNav isAuthenticated={true} canManage={true} />);
    expect(screen.queryByText("Admin")).not.toBeInTheDocument();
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
