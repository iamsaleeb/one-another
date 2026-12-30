import { act, render, screen } from "@testing-library/react";
import type { InboxNotification } from "@/domains/notifications/inbox";
import { InboxTabs } from "../inbox-tabs";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: jest.fn() }),
}));
jest.mock("@/domains/notifications/actions/notifications", () => ({
  markReadAction: jest.fn().mockResolvedValue(undefined),
  loadMoreNotificationsAction: jest.fn(),
}));

const notification = (over: Partial<InboxNotification>) => ({
  id: "n1",
  type: "EVENT_CANCELLED",
  title: "Youth Night",
  body: "Cancelled",
  data: { url: "/events/e1" },
  sentAt: new Date().toISOString(),
  readAt: null,
  ...over,
});

const tabs = (...items: InboxNotification[]) => (
  <InboxTabs initialNotifications={items} nextCursor={null} />
);

// The page is refreshed right after it opens. A new element under someone's
// finger would lose their tap.
it("keeps its links when the page returns with them marked read", async () => {
  const { rerender } = render(tabs(notification({})));
  await act(async () => {});
  const link = screen.getByRole("link", { name: /Youth Night/ });

  await act(async () =>
    rerender(tabs(notification({ readAt: new Date().toISOString() })))
  );
  expect(screen.getByRole("link", { name: /Youth Night/ })).toBe(link);
});

it("shows a notification that arrived meanwhile", async () => {
  const { rerender } = render(tabs(notification({})));
  await act(async () => {});

  // As many as before: a full page stays full.
  await act(async () =>
    rerender(tabs(notification({ id: "n2", title: "Vigil" })))
  );
  expect(screen.getByRole("link", { name: /Vigil/ })).toBeInTheDocument();
});
