import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HomeEventTabs } from "@/domains/events/components/home-event-tabs";
import type { EventCardItem } from "@/lib/types/pagination";

jest.mock("@/domains/events/components/infinite-event-list", () => ({
  InfiniteEventList: ({
    emptyMessage,
    initialItems,
  }: {
    emptyMessage?: string;
    initialItems: EventCardItem[];
  }) => (
    <div data-testid="infinite-list">
      {initialItems.length === 0 && emptyMessage && (
        <span data-testid="empty-msg">{emptyMessage}</span>
      )}
      {initialItems.map((i) => (
        <div key={i.id} data-testid="event-item">
          {i.title}
        </div>
      ))}
    </div>
  ),
}));

jest.mock("@/domains/events/components/near-events", () => ({
  NearEvents: () => <div data-testid="near" />,
}));

jest.mock("lucide-react", () => ({ CalendarDays: () => null }));

const makeItem = (id: string): EventCardItem => ({
  id,
  title: `Event ${id}`,
  datetime: null,
  endDatetime: null,
  category: "BIBLE_STUDY",
  church: { name: "Test Church" },
});

const emptyPage = { items: [], nextCursor: null };
const loadMore = jest.fn();

const guestProps = {
  defaultFilter: "other" as const,
  followedPage: emptyPage,
  otherPage: { items: [makeItem("1")], nextCursor: null },
  isAuthenticated: false,
  loadMoreFollowed: loadMore,
  loadMoreOther: loadMore,
};

const authProps = {
  defaultFilter: "followed" as const,
  followedPage: { items: [makeItem("f1")], nextCursor: null },
  otherPage: { items: [makeItem("o1")], nextCursor: null },
  isAuthenticated: true,
  loadMoreFollowed: loadMore,
  loadMoreOther: loadMore,
};

describe("HomeEventTabs", () => {
  beforeEach(() => jest.clearAllMocks());

  describe("unauthenticated", () => {
    it("offers Near me, and asks nothing until it is tapped", async () => {
      render(<HomeEventTabs {...guestProps} />);
      expect(screen.queryByTestId("near")).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole("tab", { name: "Near me" }));
      expect(screen.getByTestId("near")).toBeInTheDocument();
      expect(screen.queryByTestId("event-item")).not.toBeInTheDocument();
    });

    it("lists every event and offers no church filter", () => {
      render(<HomeEventTabs {...guestProps} />);
      expect(
        screen.queryByRole("tab", { name: "Your churches" })
      ).not.toBeInTheDocument();
      expect(screen.getByRole("tab", { name: "All events" })).toHaveAttribute(
        "data-state", "active"
      );
      expect(screen.getByTestId("event-item")).toHaveTextContent("Event 1");
    });
  });

  describe("authenticated", () => {
    // Saved Events live in My Events, so Home has no Saved tab.
    it("shows its filter options and no Saved tab", () => {
      render(<HomeEventTabs {...authProps} />);
      expect(
        screen.getByRole("tab", { name: "Your churches" })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("tab", { name: "All events" })
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("tab", { name: "Saved" })
      ).not.toBeInTheDocument();
    });

    it("activates defaultFilter on mount", () => {
      render(<HomeEventTabs {...authProps} />);
      expect(
        screen.getByRole("tab", { name: "Your churches" })
      ).toHaveAttribute("data-state", "active");
      expect(screen.getByRole("tab", { name: "All events" })).toHaveAttribute(
        "data-state",
        "off"
      );
    });

    it("defaults to All events when defaultFilter is 'other'", () => {
      render(<HomeEventTabs {...authProps} defaultFilter="other" />);
      expect(screen.getByRole("tab", { name: "All events" })).toHaveAttribute(
        "data-state", "active"
      );
    });

    it("shows followed events when Your churches is active", () => {
      render(<HomeEventTabs {...authProps} />);
      expect(screen.getByTestId("event-item")).toHaveTextContent("Event f1");
    });

    it("switches to All events list on click", async () => {
      const user = userEvent.setup();
      render(<HomeEventTabs {...authProps} />);
      await user.click(screen.getByRole("tab", { name: "All events" }));
      expect(screen.getByTestId("event-item")).toHaveTextContent("Event o1");
    });

    it("deselection guard: clicking active option keeps same list visible", async () => {
      const user = userEvent.setup();
      render(<HomeEventTabs {...authProps} />);
      // Your churches is active, click it again
      await user.click(screen.getByRole("tab", { name: "Your churches" }));
      // Should still show followed events, not empty
      expect(screen.getByTestId("event-item")).toHaveTextContent("Event f1");
    });

    it("shows empty state message when followed page has no events", async () => {
      const user = userEvent.setup();
      render(
        <HomeEventTabs
          {...authProps}
          followedPage={emptyPage}
          defaultFilter="other"
        />
      );
      await user.click(screen.getByRole("tab", { name: "Your churches" }));
      expect(
        screen.getByText(/no upcoming events from churches you follow/i)
      ).toBeInTheDocument();
    });
  });
});
