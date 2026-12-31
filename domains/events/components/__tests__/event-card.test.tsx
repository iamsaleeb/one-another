import { act, render, screen } from "@testing-library/react";
import {
  EventCard,
  EventCardSkeleton,
} from "@/domains/events/components/event-card";

const sampleEvent = {
  id: "evt-1",
  datetime: new Date("2026-03-16T09:00"),
  endDatetime: new Date("2026-03-16T11:00"),
  title: "Sunday Worship Service",
  churchName: "Grace Church",
  category: "YOUTH_MEETING",
};

describe("EventCard", () => {
  it("renders the event title", () => {
    render(<EventCard event={sampleEvent} />);
    expect(screen.getByText("Sunday Worship Service")).toBeInTheDocument();
  });

  it("renders the day in a tile and the times beside it", () => {
    const { container } = render(<EventCard event={sampleEvent} />);
    expect(
      container.querySelector('[data-slot="date-tile"]')
    ).toHaveTextContent("Mon 16 Mar");
    expect(screen.getByText("9:00 – 11:00 am")).toBeInTheDocument();
  });

  it("says when an Event over several days ends", () => {
    render(
      <EventCard
        event={{ ...sampleEvent, endDatetime: new Date("2026-03-18T14:00") }}
      />
    );
    expect(screen.getByText("Until Wed 18 Mar, 2:00 pm")).toBeInTheDocument();
  });

  it("says so while an Event has no date", () => {
    render(
      <EventCard
        event={{ ...sampleEvent, datetime: null, endDatetime: null }}
      />
    );
    expect(screen.getByText("Date TBD")).toBeInTheDocument();
  });

  it("renders the church name", () => {
    render(<EventCard event={sampleEvent} />);
    expect(screen.getByText("Grace Church")).toBeInTheDocument();
  });

  it("shows the Organiser before the Church that hosts it", () => {
    render(
      <EventCard event={{ ...sampleEvent, organiser: { name: "Youth" } }} />
    );
    expect(screen.getByText("Youth · Grace Church")).toBeInTheDocument();
  });

  it.each([
    [8, "Weekly · 8 more"],
    [0, "Weekly"],
  ])("says what stands behind a session with %i more", (more, text) => {
    render(
      <EventCard
        event={{ ...sampleEvent, series: { cadence: "WEEKLY", more } }}
      />
    );
    expect(screen.getByText(text)).toBeInTheDocument();
    // The session's own page, not the Series'.
    expect(screen.getByRole("link")).toHaveAttribute("href", "/events/evt-1");
  });

  it("renders the event's Category label", () => {
    render(<EventCard event={sampleEvent} />);
    expect(screen.getByText("Youth Meeting")).toBeInTheDocument();
  });

  it("marks a registration on the user's own lists", () => {
    render(<EventCard event={{ ...sampleEvent, isRegistered: true }} />);
    expect(screen.getByText("Registered")).toBeInTheDocument();
  });

  it("shows no registration mark by default", () => {
    render(<EventCard event={sampleEvent} />);
    expect(screen.queryByText("Registered")).not.toBeInTheDocument();
  });

  it("wraps the card in a link to the event detail page", () => {
    render(<EventCard event={sampleEvent} />);
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/events/evt-1");
  });

  it("renders correctly with a different event id in the href", () => {
    const otherEvent = { ...sampleEvent, id: "evt-99", title: "Youth Night" };
    render(<EventCard event={otherEvent} />);
    expect(screen.getByRole("link")).toHaveAttribute("href", "/events/evt-99");
    expect(screen.getByText("Youth Night")).toBeInTheDocument();
  });

  it("renders a cover photo when photoUrl is provided", () => {
    const eventWithPhoto = {
      ...sampleEvent,
      photoUrl: "https://utfs.io/f/photo.jpg",
    };
    const { container } = render(<EventCard event={eventWithPhoto} />);
    expect(container.querySelector("img")).toBeInTheDocument();
  });

  it("does not render an img when photoUrl is not provided", () => {
    const { container } = render(<EventCard event={sampleEvent} />);
    expect(container.querySelector("img")).not.toBeInTheDocument();
  });

  it("shows a Cancelled badge instead of the Category when cancelledAt is set", () => {
    const cancelledEvent = { ...sampleEvent, cancelledAt: new Date() };
    render(<EventCard event={cancelledEvent} />);
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
    expect(screen.queryByText("Youth Meeting")).not.toBeInTheDocument();
  });

  it("shows the Category badge when cancelledAt is null", () => {
    const activeEvent = { ...sampleEvent, cancelledAt: null };
    render(<EventCard event={activeEvent} />);
    expect(screen.getByText("Youth Meeting")).toBeInTheDocument();
    expect(screen.queryByText("Cancelled")).not.toBeInTheDocument();
  });

  describe("while the Event is Live", () => {
    const now = Date.now();
    const liveEvent = {
      ...sampleEvent,
      datetime: new Date(now - 60_000),
      endDatetime: new Date(now + 60_000),
    };

    it("shows Live in place of the Category", () => {
      render(<EventCard event={liveEvent} />);
      expect(screen.getByText("Live")).toBeInTheDocument();
      expect(screen.queryByText("Youth Meeting")).not.toBeInTheDocument();
    });

    it("shows Cancelled, not Live, for a cancelled Event", () => {
      render(<EventCard event={{ ...liveEvent, cancelledAt: new Date() }} />);
      expect(screen.getByText("Cancelled")).toBeInTheDocument();
      expect(screen.queryByText("Live")).not.toBeInTheDocument();
    });

    it("goes back to the Category once it ends", () => {
      jest.useFakeTimers({ now });
      try {
        render(<EventCard event={liveEvent} />);
        expect(screen.getByText("Live")).toBeInTheDocument();
        act(() => jest.advanceTimersByTime(60_001));
        expect(screen.queryByText("Live")).not.toBeInTheDocument();
        expect(screen.getByText("Youth Meeting")).toBeInTheDocument();
      } finally {
        jest.useRealTimers();
      }
    });
  });
});

describe("EventCardSkeleton", () => {
  it("stands in for the date, time, badge, title and host", () => {
    const { container } = render(<EventCardSkeleton />);
    expect(container.querySelector('[data-slot="card"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(
      5
    );
  });
});
