import { render, screen, act, waitFor } from "@testing-library/react";
import { InfiniteEventList } from "@/domains/events/components/infinite-event-list";
import type { EventCardItem, LoadMoreFn } from "@/lib/types/pagination";

// Mock EventCard to keep tests simple
jest.mock("@/domains/events/components/event-card", () => ({
  EventCardSkeleton: () => <div data-testid="skeleton" />,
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

  const scrollToEnd = () =>
    act(() => {
      intersectionCallback([
        { isIntersecting: true } as IntersectionObserverEntry,
      ]);
    });
  const titles = () =>
    screen.queryAllByTestId("event-card").map((card) => card.textContent);

  // Next keeps a list that was left, scrolled as it was. An Event deleted or
  // changed meanwhile refreshes the first page, which arrives as new props.
  it("loads its further pages again when the first page is refreshed", async () => {
    const pages: Record<
      string,
      { items: EventCardItem[]; nextCursor: string | null }
    > = {
      "cursor-1": {
        items: [makeItem("2"), makeItem("3")],
        nextCursor: "cursor-3",
      },
      "cursor-3": { items: [makeItem("4")], nextCursor: null },
    };
    const loadMore = jest.fn((cursor: string | null) =>
      Promise.resolve(pages[cursor ?? ""]!)
    );
    const list = () => (
      <InfiniteEventList
        initialItems={[makeItem("1")]}
        initialCursor="cursor-1"
        loadMore={loadMore}
      />
    );
    const { rerender } = render(list());
    scrollToEnd();
    await waitFor(() =>
      expect(titles()).toEqual(["Event 1", "Event 2", "Event 3"])
    );

    pages["cursor-1"] = { items: [makeItem("3")], nextCursor: "cursor-3" };
    rerender(list());
    // As far as it was scrolled, without the one that is gone.
    await waitFor(() =>
      expect(titles()).toEqual(["Event 1", "Event 3", "Event 4"])
    );
    expect(loadMore.mock.calls).toEqual([
      ["cursor-1"],
      ["cursor-1"],
      ["cursor-3"],
    ]);
  });

  describe("without a connection", () => {
    const loadMore = jest.fn<ReturnType<LoadMoreFn>, Parameters<LoadMoreFn>>();
    const list = () => (
      <InfiniteEventList
        initialItems={[makeItem("1")]}
        initialCursor="cursor-1"
        loadMore={loadMore}
      />
    );
    beforeEach(() => {
      loadMore.mockReset();
      jest.spyOn(console, "error").mockImplementation(() => {});
    });
    afterEach(() => jest.restoreAllMocks());

    it("keeps what it shows, and loads more when scrolled again", async () => {
      loadMore.mockRejectedValueOnce(new TypeError("Failed to fetch"));
      loadMore.mockResolvedValueOnce({
        items: [makeItem("2")],
        nextCursor: null,
      });
      render(list());
      scrollToEnd();
      await waitFor(() => expect(console.error).toHaveBeenCalled());
      expect(titles()).toEqual(["Event 1"]);
      scrollToEnd();
      await waitFor(() => expect(titles()).toEqual(["Event 1", "Event 2"]));
    });

    it("keeps its further pages when they can't be loaded again", async () => {
      loadMore.mockResolvedValueOnce({
        items: [makeItem("2")],
        nextCursor: "cursor-2",
      });
      const { rerender } = render(list());
      scrollToEnd();
      await waitFor(() => expect(titles()).toEqual(["Event 1", "Event 2"]));

      loadMore.mockRejectedValueOnce(new TypeError("Failed to fetch"));
      rerender(list());
      await waitFor(() => expect(console.error).toHaveBeenCalled());
      expect(titles()).toEqual(["Event 1", "Event 2"]);

      loadMore.mockResolvedValueOnce({
        items: [makeItem("3")],
        nextCursor: null,
      });
      scrollToEnd();
      await waitFor(() =>
        expect(titles()).toEqual(["Event 1", "Event 2", "Event 3"])
      );
      expect(loadMore).toHaveBeenLastCalledWith("cursor-2");
    });
  });

  describe("a page asked for before a refresh", () => {
    const answers: Array<(page: Awaited<ReturnType<LoadMoreFn>>) => void> = [];
    const loadMore = jest.fn(
      () => new Promise<Awaited<ReturnType<LoadMoreFn>>>((r) => answers.push(r))
    );
    const answer = (id: string, nextCursor: string | null) =>
      act(async () => {
        answers.shift()!({ items: [makeItem(id)], nextCursor });
        await Promise.resolve();
      });
    const list = () => (
      <InfiniteEventList
        initialItems={[makeItem("1")]}
        initialCursor="cursor-1"
        loadMore={loadMore}
      />
    );
    beforeEach(() => answers.splice(0));

    it("still shows when it is the first, as nothing would ask again", async () => {
      const { rerender } = render(list());
      scrollToEnd();
      rerender(list());
      await answer("2", null);
      expect(titles()).toEqual(["Event 1", "Event 2"]);
    });

    it("is dropped when the pages before it are loaded again", async () => {
      const { rerender } = render(list());
      scrollToEnd();
      await answer("2", "cursor-2");
      scrollToEnd();
      rerender(list());
      await answer("3 old", null);
      expect(titles()).toEqual(["Event 1", "Event 2"]);
      await answer("2 new", "cursor-2");
      expect(titles()).toEqual(["Event 1", "Event 2 new"]);
      // The end of the list may still be in view, so it is watched afresh.
      scrollToEnd();
      await answer("3", null);
      expect(titles()).toEqual(["Event 1", "Event 2 new", "Event 3"]);
    });
  });
});
