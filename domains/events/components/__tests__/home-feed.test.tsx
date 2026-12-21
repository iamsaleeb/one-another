import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Geolocation } from "@capacitor/geolocation";
import { HomeFeed } from "@/domains/events/components/home-feed";
import {
  churchesToMeasureFromAction,
  nearbyEventsAction,
} from "@/domains/locations/actions/nearby";
import {
  loadMoreAllEventsAction,
  loadMoreFollowedEventsAction,
} from "@/domains/events/actions/pagination";

jest.mock("@capacitor/geolocation", () => ({
  Geolocation: { getCurrentPosition: jest.fn() },
}));
jest.mock("@/domains/locations/actions/nearby", () => ({
  nearbyEventsAction: jest.fn(),
  churchesToMeasureFromAction: jest.fn(),
}));
jest.mock("@/domains/events/actions/pagination", () => ({
  loadMoreAllEventsAction: jest.fn(),
  loadMoreFollowedEventsAction: jest.fn(),
}));
// jsdom can't run the sheet's slide; it shows while open.
jest.mock("@/components/ui/drawer", () => {
  const Pass = ({ children }: { children?: React.ReactNode }) => (
    <div>{children}</div>
  );
  return {
    Drawer: ({
      open,
      children,
    }: {
      open: boolean;
      children?: React.ReactNode;
    }) => (open ? <div role="dialog">{children}</div> : null),
    DrawerContent: Pass,
    DrawerHeader: Pass,
    DrawerBody: Pass,
    DrawerFooter: Pass,
    DrawerTitle: Pass,
    DrawerClose: Pass,
  };
});
const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const position = Geolocation.getCurrentPosition as jest.Mock;
const search = nearbyEventsAction as jest.Mock;
const churches = churchesToMeasureFromAction as jest.Mock;
const all = loadMoreAllEventsAction as jest.Mock;
const followed = loadMoreFollowedEventsAction as jest.Mock;

const stMary = { id: "c1", name: "St Mary's" };
const event = (id: string, title: string, distance?: number) => ({
  id,
  title,
  datetime: null,
  endDatetime: null,
  category: "BIBLE_STUDY",
  church: { name: "St Mary's" },
  distance,
});
const found = (church: typeof stMary | null) => ({
  church,
  items: [event("e1", "Picnic", 12_300)],
  nextCursor: null,
});

const noSearch = { type: "all" as const, following: false };
const feed = (props: Partial<Parameters<typeof HomeFeed>[0]> = {}) => (
  <HomeFeed params={noSearch} isAuthenticated={true} {...props} />
);

const locationChip = (name: RegExp) => screen.findByRole("button", { name });

async function openSheet(name: RegExp = /Location/) {
  await userEvent.click(await locationChip(name));
  return screen.findByRole("dialog");
}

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
  all.mockResolvedValue({
    items: [event("e2", "Everyone's picnic")],
    nextCursor: null,
  });
  followed.mockResolvedValue({
    items: [event("e3", "Our picnic")],
    nextCursor: null,
  });
});

it("opens on what is near, from a rounded position within 100 km", async () => {
  render(feed());
  expect(await screen.findByText("Picnic")).toBeInTheDocument();
  expect(screen.getByText("12 km")).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Location: Near you · 100 km" })
  ).toBeInTheDocument();
  expect(search).toHaveBeenCalledWith(
    { origin: { latitude: -33.87, longitude: 151.21 }, radius: 100 },
    null,
    false
  );
  // Nothing else is fetched.
  expect(all).not.toHaveBeenCalled();
  expect(followed).not.toHaveBeenCalled();
});

it("narrows the distance without asking for the position again, and remembers it", async () => {
  const { unmount } = render(feed());
  await screen.findByText("Picnic");
  const sheet = await openSheet();
  await userEvent.click(within(sheet).getByRole("radio", { name: "25 km" }));
  expect(await locationChip(/Location: Near you · 25 km/)).toBeInTheDocument();
  expect(search).toHaveBeenLastCalledWith(
    expect.objectContaining({ radius: 25 }),
    null,
    false
  );
  expect(position).toHaveBeenCalledTimes(1);

  unmount();
  render(feed());
  expect(await locationChip(/Near you · 25 km/)).toBeInTheDocument();
});

it("lists every event, fetched only then, when looking anywhere", async () => {
  render(feed());
  await screen.findByText("Picnic");
  const sheet = await openSheet();
  await userEvent.click(within(sheet).getByRole("radio", { name: "Anywhere" }));
  expect(await screen.findByText("Everyone's picnic")).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Location: Anywhere" })
  ).toBeInTheDocument();
  expect(all).toHaveBeenCalledWith(null);
});

it("does not ask for the position when the user chose anywhere before", async () => {
  localStorage.setItem("near-reach", "anywhere");
  render(feed());
  expect(await screen.findByText("Everyone's picnic")).toBeInTheDocument();
  expect(position).not.toHaveBeenCalled();
  expect(search).not.toHaveBeenCalled();
});

it("keeps to followed churches when Following is on", async () => {
  render(feed({ params: { ...noSearch, following: true } }));
  await screen.findByText("Picnic");
  expect(search).toHaveBeenCalledWith(expect.anything(), null, true);

  localStorage.setItem("near-reach", "anywhere");
  render(feed({ params: { ...noSearch, following: true } }));
  expect(await screen.findByText("Our picnic")).toBeInTheDocument();
});

it("puts Following in the URL", async () => {
  render(feed());
  await userEvent.click(
    await screen.findByRole("button", { name: "Following" })
  );
  expect(push).toHaveBeenCalledWith("/?following=1");
});

it("offers guests no Following chip", async () => {
  render(feed({ isAuthenticated: false }));
  await screen.findByText("Picnic");
  expect(
    screen.queryByRole("button", { name: "Following" })
  ).not.toBeInTheDocument();
});

it("falls back to the Church the server works out", async () => {
  position.mockRejectedValue(new Error("denied"));
  search.mockResolvedValue(found(stMary));
  render(feed());
  expect(await locationChip(/100 km · St Mary's/)).toBeInTheDocument();
  expect(search).toHaveBeenCalledWith(
    { origin: null, radius: 100 },
    null,
    false
  );
});

it("asks for a Church when there is nothing to go on, and remembers it", async () => {
  position.mockRejectedValue(new Error("denied"));
  search.mockResolvedValueOnce(null).mockResolvedValue(found(stMary));
  const { unmount } = render(feed());
  await userEvent.click(
    await screen.findByRole("button", { name: "Choose a church" })
  );
  const sheet = await screen.findByRole("dialog");
  await userEvent.click(within(sheet).getByRole("combobox"));
  await userEvent.click(
    await screen.findByRole("option", { name: "St Mary's" })
  );
  expect(await locationChip(/km · St Mary's/)).toBeInTheDocument();
  expect(search).toHaveBeenLastCalledWith(
    { origin: { churchId: "c1" }, radius: 100 },
    null,
    false
  );

  unmount();
  position.mockClear();
  render(feed());
  expect(await locationChip(/km · St Mary's/)).toBeInTheDocument();
  expect(position).not.toHaveBeenCalled();
});

it("lets a user with no location look anywhere instead", async () => {
  position.mockRejectedValue(new Error("denied"));
  search.mockResolvedValue(null);
  render(feed());
  await userEvent.click(
    await screen.findByRole("button", { name: "Show events anywhere" })
  );
  expect(await screen.findByText("Everyone's picnic")).toBeInTheDocument();
});

it("carries on without a remembered Church that has gone", async () => {
  localStorage.setItem("near-church", "gone");
  search.mockResolvedValueOnce(null);
  render(feed());
  expect(await locationChip(/Near you/)).toBeInTheDocument();
  await screen.findByText("Picnic");
  expect(search).toHaveBeenCalledTimes(2);
  expect(localStorage.getItem("near-church")).toBeNull();
});

it("offers to try again when the search fails", async () => {
  search.mockRejectedValueOnce(new Error("offline"));
  render(feed());
  await userEvent.click(
    await screen.findByRole("button", { name: "Try again" })
  );
  expect(await screen.findByText("Picnic")).toBeInTheDocument();
});

it("keeps the Church just chosen when the distance changes before it loads", async () => {
  render(feed());
  await screen.findByText("Picnic");
  search.mockReturnValueOnce(new Promise(() => {}));
  const sheet = await openSheet();
  await userEvent.click(within(sheet).getByRole("combobox"));
  await userEvent.click(
    await screen.findByRole("option", { name: "St Mary's" })
  );
  search.mockResolvedValue(found(stMary));
  await userEvent.click(
    within(await screen.findByRole("dialog")).getByRole("radio", {
      name: "25 km",
    })
  );
  expect(await locationChip(/25 km · St Mary's/)).toBeInTheDocument();
  expect(search).toHaveBeenLastCalledWith(
    { origin: { churchId: "c1" }, radius: 25 },
    null,
    false
  );
});

it("offers to try again when every event fails to load", async () => {
  localStorage.setItem("near-reach", "anywhere");
  all.mockRejectedValueOnce(new Error("offline"));
  render(feed());
  await userEvent.click(
    await screen.findByRole("button", { name: "Try again" })
  );
  expect(await screen.findByText("Everyone's picnic")).toBeInTheDocument();
});
