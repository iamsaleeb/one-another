import { act, render, screen, within } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server.edge";
import { EventDayList } from "@/domains/events/components/event-day-list";

// A visitor in Sydney, wherever the tests run.
jest.mock("@/lib/datetime", () => {
  const actual = jest.requireActual("@/lib/datetime");
  return {
    ...actual,
    browserTimeZone: () => "Australia/Sydney",
    formatEventDatetime: (date: Date, timeZone = "Australia/Sydney") =>
      actual.formatEventDatetime(date, timeZone),
  };
});

const makeEvent = (id: string, start: string, hours = 2) => ({
  id,
  title: `Event ${id}`,
  datetime: new Date(start),
  endDatetime: new Date(Date.parse(start) + hours * 3_600_000),
  category: "BIBLE_STUDY",
  churchName: "Grace Church",
});

const events = [
  makeEvent("1", "2026-12-20T08:00:00Z"),
  makeEvent("2", "2026-12-20T09:00:00Z"),
  // 9am on the 21st in Sydney.
  makeEvent("3", "2026-12-20T22:00:00Z"),
  makeEvent("4", "2026-12-23T08:00:00Z"),
];

const headings = () =>
  screen.getAllByRole("heading").map((h) => h.textContent?.trim());

// 6pm on 20 December in Sydney.
beforeEach(() => jest.useFakeTimers({ now: new Date("2026-12-20T07:00:00Z") }));
afterEach(() => jest.useRealTimers());

describe("EventDayList", () => {
  it("heads each of the visitor's days, with that day's Events under it", () => {
    render(<EventDayList events={events} />);
    expect(headings()).toEqual([
      "Today Sun 20 December",
      "Tomorrow Mon 21 December",
      "Wed 23 December",
    ]);
    const heading = screen.getByRole("heading", { name: /^Today/ });
    const today = heading.closest("section") as HTMLElement;
    expect(
      within(today)
        .getAllByRole("link")
        .map((l) => l.getAttribute("href"))
    ).toEqual(["/events/1", "/events/2"]);
  });

  it("sits under a section's own heading when asked", () => {
    render(<EventDayList events={events} headingLevel="h3" />);
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(3);
  });

  it("moves on to the new day while the screen stays open", () => {
    render(<EventDayList events={events} />);
    act(() => jest.advanceTimersByTime(24 * 3_600_000));
    expect(headings()).toContain("Today Mon 21 December");
  });

  it("replaces the server's UTC days and times once hydrated", async () => {
    const onRecoverableError = jest.fn();
    const container = document.createElement("div");
    container.innerHTML = renderToString(<EventDayList events={events} />);
    expect(container).toHaveTextContent("SUN, 20 DEC | 10:00 PM");
    expect(container).not.toHaveTextContent("Today");

    document.body.append(container);
    const root = await act(async () =>
      hydrateRoot(container, <EventDayList events={events} />, {
        onRecoverableError,
      })
    );
    expect(container).toHaveTextContent("Tomorrow Mon 21 December");
    expect(container).toHaveTextContent("MON, 21 DEC | 9:00 AM");
    expect(container).not.toHaveTextContent("10:00 PM");
    expect(onRecoverableError).not.toHaveBeenCalled();
    act(() => root.unmount());
    container.remove();
  });
});
