import { render, screen, act, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BottomNav } from "@/components/bottom-nav";
import { InboxReadProvider } from "@/domains/notifications/components/inbox-read-provider";
import { Tabs } from "@/components/ui/tabs";
import { NotificationList as TabPanels } from "../notification-list";
import type { InboxFilter } from "../types";
import {
  loadMoreNotificationsAction,
  markReadAction,
} from "@/domains/notifications/actions/notifications";

const mockRefresh = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh }),
  usePathname: () => "/inbox",
  useSearchParams: () => new URLSearchParams(),
}));

jest.mock("@/domains/notifications/actions/notifications", () => ({
  markReadAction: jest.fn().mockResolvedValue(undefined),
  loadMoreNotificationsAction: jest.fn(),
}));

const mockMarkReadAction = jest.mocked(markReadAction);
const mockLoadMore = jest.mocked(loadMoreNotificationsAction);

jest.mock("@/domains/notifications/components/notification-item", () => ({
  NotificationItem: ({ notification }: { notification: { id: string } }) => (
    <div data-testid={`notification-${notification.id}`} />
  ),
}));

const unreadNotification = {
  id: "1",
  type: "EVENT_REMINDER",
  title: "Test event",
  body: "Starting soon",
  data: { url: "/events/e1" },
  sentAt: new Date().toISOString(),
  readAt: null,
};

const readNotification = {
  id: "2",
  type: "EVENT_REMINDER",
  title: "Past event",
  body: "Already read",
  data: { url: "/events/e1" },
  sentAt: new Date().toISOString(),
  readAt: new Date().toISOString(),
};

// The list is the Inbox's tab panels, so it renders inside its tabs.
function NotificationList(
  props: React.ComponentProps<typeof TabPanels> & { filter: InboxFilter }
) {
  return (
    <Tabs value={props.filter}>
      <TabPanels {...props} />
    </Tabs>
  );
}

beforeEach(() => jest.clearAllMocks());

describe("NotificationList", () => {
  describe("filter='all' (default)", () => {
    it("calls markReadAction on mount when there are unread notifications", async () => {
      render(
        <NotificationList
          initialNotifications={[unreadNotification]}
          nextCursor={null}
          filter="all"
        />
      );
      await waitFor(() => {
        expect(mockMarkReadAction).toHaveBeenCalled();
      });
    });

    // Its dot goes as they are marked, which must not change the bar's HTML
    // before React has taken it over.
    it("waits for the bottom nav to be ready", async () => {
      const list = (
        <NotificationList
          initialNotifications={[unreadNotification]}
          nextCursor={null}
          filter="all"
        />
      );
      const { rerender } = render(
        <InboxReadProvider>{list}</InboxReadProvider>
      );
      await act(async () => {});
      expect(mockMarkReadAction).not.toHaveBeenCalled();

      rerender(
        <InboxReadProvider>
          {list}
          <BottomNav isAuthenticated unreadCount={1} />
        </InboxReadProvider>
      );
      await waitFor(() => expect(mockMarkReadAction).toHaveBeenCalledTimes(1));
    });

    it("does not call markReadAction when all notifications are already read", async () => {
      render(
        <NotificationList
          initialNotifications={[readNotification]}
          nextCursor={null}
          filter="all"
        />
      );
      await act(async () => {});
      expect(mockMarkReadAction).not.toHaveBeenCalled();
    });
  });

  describe("filter='unread'", () => {
    it("does not call markReadAction even when there are unread notifications", async () => {
      render(
        <NotificationList
          initialNotifications={[unreadNotification]}
          nextCursor={null}
          filter="unread"
        />
      );
      await act(async () => {});
      expect(mockMarkReadAction).not.toHaveBeenCalled();
    });

    it("only displays notifications where readAt is null", () => {
      render(
        <NotificationList
          initialNotifications={[unreadNotification, readNotification]}
          nextCursor={null}
          filter="unread"
        />
      );
      expect(screen.getByTestId("notification-1")).toBeInTheDocument();
      expect(screen.queryByTestId("notification-2")).not.toBeInTheDocument();
    });
  });
});

describe("NotificationList — optimistic read", () => {
  it("leaves notifications unread when opened on the Unread view", async () => {
    let finish: () => void = () => {};
    mockMarkReadAction.mockReturnValue(
      new Promise<void>((r) => {
        finish = r;
      })
    );
    render(
      <NotificationList
        initialNotifications={[unreadNotification]}
        nextCursor={null}
        filter="unread"
      />
    );
    // The unread filter is not where marking starts, so nothing is hidden.
    expect(screen.getByTestId("notification-1")).toBeInTheDocument();
    finish();
  });

  it("empties the Unread view at once when marking from All", async () => {
    jest.spyOn(console, "error").mockImplementationOnce(() => {});
    let fail: () => void = () => {};
    mockMarkReadAction.mockReturnValue(
      new Promise<void>((_, reject) => {
        fail = () => reject(new Error("offline"));
      })
    );
    const { rerender } = render(
      <NotificationList
        initialNotifications={[unreadNotification]}
        nextCursor={null}
        filter="all"
      />
    );
    await waitFor(() => expect(mockMarkReadAction).toHaveBeenCalled());
    rerender(
      <NotificationList
        initialNotifications={[unreadNotification]}
        nextCursor={null}
        filter="unread"
      />
    );
    expect(screen.queryByTestId("notification-1")).not.toBeInTheDocument();
    expect(screen.getByText("No unread notifications")).toBeInTheDocument();

    // Marking failed: the notification is unread again.
    await act(async () => fail());
    expect(await screen.findByTestId("notification-1")).toBeInTheDocument();
  });

  it("marks read once, not on every return to All", async () => {
    mockMarkReadAction.mockResolvedValue(undefined);
    // The newest is read already, so refreshed data looks the same on top.
    const list = (filter: InboxFilter) => (
      <NotificationList
        initialNotifications={[readNotification, unreadNotification]}
        nextCursor={null}
        filter={filter}
      />
    );
    const { rerender } = render(list("all"));
    await waitFor(() => expect(mockRefresh).toHaveBeenCalledTimes(1));

    rerender(list("unread"));
    expect(screen.queryByTestId("notification-1")).not.toBeInTheDocument();
    rerender(list("all"));
    await act(async () => {});

    expect(mockMarkReadAction).toHaveBeenCalledTimes(1);
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });
});

describe("NotificationList — Load more", () => {
  const cursor = (id: string) => ({ createdAt: readNotification.sentAt, id });
  const item = (id: string) => ({ ...readNotification, id });

  it("loads from each page's cursor and appends, until there is no more", async () => {
    const user = userEvent.setup();
    mockLoadMore
      .mockResolvedValueOnce({
        items: [item("b")],
        hasMore: true,
        nextCursor: cursor("b"),
      })
      .mockResolvedValueOnce({
        items: [item("c")],
        hasMore: false,
        nextCursor: null,
      });
    render(
      <NotificationList
        initialNotifications={[item("a")]}
        nextCursor={cursor("a")}
        filter="all"
      />
    );

    await user.click(screen.getByRole("button", { name: "Load more" }));
    expect(await screen.findByTestId("notification-b")).toBeInTheDocument();
    // The button says "Loading..." for a moment after the items show.
    await user.click(await screen.findByRole("button", { name: "Load more" }));
    expect(await screen.findByTestId("notification-c")).toBeInTheDocument();

    expect(mockLoadMore.mock.calls).toEqual([[cursor("a")], [cursor("b")]]);
    expect(screen.getByTestId("notification-a")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Load more" })
    ).not.toBeInTheDocument();
  });

  it("offers no Load more without a cursor", () => {
    render(
      <NotificationList
        initialNotifications={[item("a")]}
        nextCursor={null}
        filter="all"
      />
    );
    expect(
      screen.queryByRole("button", { name: "Load more" })
    ).not.toBeInTheDocument();
  });
});
