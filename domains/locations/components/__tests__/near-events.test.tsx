import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Geolocation } from "@capacitor/geolocation";
import { NearEvents } from "@/domains/events/components/near-events";
import {
  churchesToMeasureFromAction,
  nearbyEventsAction,
} from "../../actions/nearby";

jest.mock("@capacitor/geolocation", () => ({
  Geolocation: { getCurrentPosition: jest.fn() },
}));
jest.mock("../../actions/nearby", () => ({
  nearbyEventsAction: jest.fn(),
  churchesToMeasureFromAction: jest.fn(),
}));

const position = Geolocation.getCurrentPosition as jest.Mock;
const search = nearbyEventsAction as jest.Mock;
const churches = churchesToMeasureFromAction as jest.Mock;

const stMary = { id: "c1", name: "St Mary's" };
const event = {
  id: "e1",
  title: "Picnic",
  datetime: null,
  endDatetime: null,
  category: "BIBLE_STUDY",
  church: { name: "St Mary's" },
  distance: 12_300,
};
const found = (church: typeof stMary | null) => ({
  church,
  items: [event],
  nextCursor: null,
});

// Radix's Select needs these, which jsdom doesn't have.
Element.prototype.scrollIntoView = jest.fn();
Element.prototype.hasPointerCapture = jest.fn(() => false);

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  position.mockResolvedValue({
    coords: { latitude: -33.873212, longitude: 151.206141 },
  });
  search.mockResolvedValue(found(null));
  churches.mockResolvedValue([stMary]);
});

it("searches from a rounded position within 100 km", async () => {
  render(<NearEvents />);
  expect(await screen.findByText("Picnic")).toBeInTheDocument();
  expect(screen.getByText("12 km")).toBeInTheDocument();
  expect(screen.getByText("Near you")).toBeInTheDocument();
  expect(search).toHaveBeenCalledWith(
    { origin: { latitude: -33.87, longitude: 151.21 }, radius: 100 },
    null
  );
});

it("narrows the distance without asking for the position again", async () => {
  render(<NearEvents />);
  await screen.findByText("Picnic");
  await userEvent.click(screen.getByRole("radio", { name: "25 km" }));
  await screen.findByText("Picnic");
  expect(search).toHaveBeenLastCalledWith(
    expect.objectContaining({ radius: 25 }),
    null
  );
  expect(position).toHaveBeenCalledTimes(1);
});

it("falls back to the Church the server works out", async () => {
  position.mockRejectedValue(new Error("denied"));
  search.mockResolvedValue(found(stMary));
  render(<NearEvents />);
  expect(await screen.findByText("Near St Mary's")).toBeInTheDocument();
  expect(search).toHaveBeenCalledWith({ origin: null, radius: 100 }, null);
});

it("asks for a Church when there is nothing to go on, and remembers it", async () => {
  position.mockRejectedValue(new Error("denied"));
  search.mockResolvedValueOnce(null).mockResolvedValue(found(stMary));
  const { unmount } = render(<NearEvents />);
  expect(
    await screen.findByText(/We couldn't find your location/)
  ).toBeInTheDocument();
  await userEvent.click(screen.getByRole("combobox"));
  await userEvent.click(
    await screen.findByRole("option", { name: "St Mary's" })
  );
  expect(await screen.findByText("Near St Mary's")).toBeInTheDocument();
  expect(search).toHaveBeenLastCalledWith(
    { origin: { churchId: "c1" }, radius: 100 },
    null
  );

  unmount();
  position.mockClear();
  render(<NearEvents />);
  expect(await screen.findByText("Near St Mary's")).toBeInTheDocument();
  expect(position).not.toHaveBeenCalled();
});

it("keeps the Church just chosen when the distance changes before it loads", async () => {
  render(<NearEvents />);
  await screen.findByText("Near you");
  search.mockReturnValueOnce(new Promise(() => {}));
  await userEvent.click(screen.getByRole("button", { name: "Change" }));
  await userEvent.click(screen.getByRole("combobox"));
  await userEvent.click(
    await screen.findByRole("option", { name: "St Mary's" })
  );
  search.mockResolvedValue(found(stMary));
  await userEvent.click(screen.getByRole("radio", { name: "25 km" }));
  expect(await screen.findByText("Near St Mary's")).toBeInTheDocument();
  expect(search).toHaveBeenLastCalledWith(
    { origin: { churchId: "c1" }, radius: 25 },
    null
  );
});

it("carries on without a remembered Church that has gone", async () => {
  localStorage.setItem("near-church", "gone");
  search.mockResolvedValueOnce(null);
  render(<NearEvents />);
  expect(await screen.findByText("Near you")).toBeInTheDocument();
  expect(search).toHaveBeenCalledTimes(2);
  expect(localStorage.getItem("near-church")).toBeNull();
});

it("offers to try again when the search fails", async () => {
  search.mockRejectedValueOnce(new Error("offline"));
  render(<NearEvents />);
  await userEvent.click(
    await screen.findByRole("button", { name: "Try again" })
  );
  expect(await screen.findByText("Picnic")).toBeInTheDocument();
});
