import { render, screen, act, waitFor } from "@testing-library/react";
import { Tabs } from "@/components/ui/tabs";
import { NotificationList as TabPanels } from "../notification-list";
import type { InboxFilter } from "../types";
import { markReadAction } from "@/domains/notifications/actions/notifications";

const mockRefresh = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

jest.mock("@/domains/notifications/actions/notifications", () => ({
  markReadAction: jest.fn().mockResolvedValue(undefined),
  loadMoreNotificationsAction: jest.fn(),
}));

const mockMarkReadAction = jest.mocked(markReadAction);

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
          hasMore={false}
          filter="all"
        />
      );
      await waitFor(() => {
        expect(mockMarkReadAction).toHaveBeenCalled();
      });
    });

    it("does not call markReadAction when all notifications are already read", async () => {
      render(
        <NotificationList
          initialNotifications={[readNotification]}
          hasMore={false}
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
          hasMore={false}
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
          hasMore={false}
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
        hasMore={false}
        filter="unread"
      />
    );
    // The unread filter is not where marking starts, so nothing is hidden.
    expect(screen.getByTestId("notification-1")).toBeInTheDocument();
    finish();
  });

  it("empties the Unread view at once when marking from All", async () => {
    let finish: () => void = () => {};
    mockMarkReadAction.mockReturnValue(
      new Promise<void>((r) => {
        finish = r;
      })
    );
    const { rerender } = render(
      <NotificationList
        initialNotifications={[unreadNotification]}
        hasMore={false}
        filter="all"
      />
    );
    await waitFor(() => expect(mockMarkReadAction).toHaveBeenCalled());
    rerender(
      <NotificationList
        initialNotifications={[unreadNotification]}
        hasMore={false}
        filter="unread"
      />
    );
    expect(screen.queryByTestId("notification-1")).not.toBeInTheDocument();
    expect(screen.getByText("No unread notifications")).toBeInTheDocument();

    // Marking failed and nothing refreshed: the notification is unread again.
    await act(async () => finish());
    expect(await screen.findByTestId("notification-1")).toBeInTheDocument();
  });
});
