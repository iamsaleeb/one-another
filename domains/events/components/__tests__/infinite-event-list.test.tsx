import { render, screen, act, waitFor } from "@testing-library/react";
import { InfiniteEventList } from "@/domains/events/components/infinite-event-list";
import type { EventCardItem } from "@/lib/types/pagination";

// Mock EventCard to keep tests simple
jest.mock("@/domains/events/components/event-card", () => ({
  EventCard: ({ event }: { event: { title: string } }) => (
    <div data-testid="event-card">{event.title}</div>
  ),
}));

// Mock Skeleton
jest.mock("@/components/ui/skeleton", () => ({
  Skeleton: () => <div data-testid="skeleton" />,
}));

// Mock lucide icon used by the empty state
jest.mock("lucide-react", () => ({ CalendarDays: () => null }));

const makeItem = (id: string): EventCardItem => ({
  id,
  title: `Event ${id}`,
  datetime: null,
  endDatetime: null,
  category: "BIBLE_STUDY",
  church: { name: "Test Church" },
});

let intersectionCallback: (
  entries: IntersectionObserverEntry[]
) => void = () => {};

beforeEach(() => {
  jest.clearAllMocks();
  global.IntersectionObserver = jest.fn((cb) => {
    intersectionCallback = cb;
    return {
      observe: jest.fn(),
      unobserve: jest.fn(),
      disconnect: jest.fn(),
    };
  }) as unknown as typeof IntersectionObserver;
});

describe("InfiniteEventList", () => {
  it("renders all initial items", () => {
    render(
      <InfiniteEventList
        initialItems={[makeItem("1"), makeItem("2")]}
        initialCursor={null}
        loadMore={jest.fn()}
      />
    );
    expect(screen.getAllByTestId("event-card")).toHaveLength(2);
  });

  it("renders the title when provided", () => {
    render(
      <InfiniteEventList
        initialItems={[makeItem("1")]}
        initialCursor={null}
        loadMore={jest.fn()}
        title="Upcoming Events"
      />
    );
    expect(screen.getByText("Upcoming Events")).toBeInTheDocument();
  });

  it("shows empty state when no items and no cursor", () => {
    render(
      <InfiniteEventList
        initialItems={[]}
        initialCursor={null}
        loadMore={jest.fn()}
        emptyMessage="Nothing here"
      />
    );
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
  });

  it("does not show empty state when items exist", () => {
    render(
      <InfiniteEventList
        initialItems={[makeItem("1")]}
        initialCursor={null}
        loadMore={jest.fn()}
      />
    );
    expect(
      document.querySelector('[data-slot="empty"]')
    ).not.toBeInTheDocument();
  });

  it("does not render sentinel when cursor is null", () => {
    render(
      <InfiniteEventList
        initialItems={[makeItem("1")]}
        initialCursor={null}
        loadMore={jest.fn()}
      />
    );
    // No IntersectionObserver should be created
    expect(global.IntersectionObserver).not.toHaveBeenCalled();
  });

  it("sets up IntersectionObserver when cursor is not null", () => {
    render(
      <InfiniteEventList
        initialItems={[makeItem("1")]}
        initialCursor="cursor-1"
        loadMore={jest.fn()}
      />
    );
    expect(global.IntersectionObserver).toHaveBeenCalled();
  });

  it("calls loadMore with current cursor when sentinel intersects", async () => {
    const loadMore = jest
      .fn()
      .mockResolvedValue({ items: [], nextCursor: null });
    render(
      <InfiniteEventList
        initialItems={[makeItem("1")]}
        initialCursor="cursor-1"
        loadMore={loadMore}
      />
    );
    act(() => {
      intersectionCallback([
        { isIntersecting: true } as IntersectionObserverEntry,
      ]);
    });
    await waitFor(() => {
      expect(loadMore).toHaveBeenCalledWith("cursor-1");
    });
  });

  it("appends new items after loadMore resolves", async () => {
    const loadMore = jest.fn().mockResolvedValue({
      items: [makeItem("2"), makeItem("3")],
      nextCursor: null,
    });
    render(
      <InfiniteEventList
        initialItems={[makeItem("1")]}
        initialCursor="cursor-1"
        loadMore={loadMore}
      />
    );
    act(() => {
      intersectionCallback([
        { isIntersecting: true } as IntersectionObserverEntry,
      ]);
    });
    await waitFor(() => {
      expect(screen.getAllByTestId("event-card")).toHaveLength(3);
    });
  });

  it("adds a next page's Events to the day they share with the last", async () => {
    const on = (id: string, datetime: string) => ({
      ...makeItem(id),
      datetime: new Date(datetime),
    });
    const loadMore = jest.fn().mockResolvedValue({
      items: [on("2", "2030-03-16T13:00"), on("3", "2030-03-17T09:00")],
      nextCursor: null,
    });
    render(
      <InfiniteEventList
        initialItems={[on("1", "2030-03-16T09:00")]}
        initialCursor="cursor-1"
        loadMore={loadMore}
      />
    );
    act(() => {
      intersectionCallback([
        { isIntersecting: true } as IntersectionObserverEntry,
      ]);
    });
    await waitFor(() =>
      expect(screen.getAllByRole("heading").map((h) => h.textContent)).toEqual([
        "Sat 16 March",
        "Sun 17 March",
      ])
    );
    expect(
      screen.getAllByTestId("event-card").map((c) => c.textContent)
    ).toEqual(["Event 1", "Event 2", "Event 3"]);
  });

  it("does not call loadMore when isIntersecting is false", async () => {
    const loadMore = jest.fn();
    render(
      <InfiniteEventList
        initialItems={[makeItem("1")]}
        initialCursor="cursor-1"
        loadMore={loadMore}
      />
    );
    act(() => {
      intersectionCallback([
        { isIntersecting: false } as IntersectionObserverEntry,
      ]);
    });
    expect(loadMore).not.toHaveBeenCalled();
  });

  it("stops setting up observer after nextCursor becomes null", async () => {
    const loadMore = jest
      .fn()
      .mockResolvedValue({ items: [makeItem("2")], nextCursor: null });
    render(
      <InfiniteEventList
        initialItems={[makeItem("1")]}
        initialCursor="cursor-1"
        loadMore={loadMore}
      />
    );
    act(() => {
      intersectionCallback([
        { isIntersecting: true } as IntersectionObserverEntry,
      ]);
    });
    await waitFor(() => expect(loadMore).toHaveBeenCalledTimes(1));
    // After cursor becomes null the observer should not be re-registered
    act(() => {
      intersectionCallback([
        { isIntersecting: true } as IntersectionObserverEntry,
      ]);
    });
    expect(loadMore).toHaveBeenCalledTimes(1);
  });
});
