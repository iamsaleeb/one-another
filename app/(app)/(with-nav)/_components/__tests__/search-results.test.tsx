import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Geolocation } from "@capacitor/geolocation";
import { nearbyAddressesAction } from "@/domains/locations/actions/nearby";
import {
  SearchResults,
  type ResultChurch,
  type ResultEvent,
} from "../search-results";

jest.mock("@capacitor/geolocation", () => ({
  Geolocation: { getCurrentPosition: jest.fn() },
}));
jest.mock("@/domains/locations/actions/nearby", () => ({
  nearbyAddressesAction: jest.fn(),
  churchesToMeasureFromAction: jest.fn().mockResolvedValue([]),
}));
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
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

const position = Geolocation.getCurrentPosition as jest.Mock;
const distances = nearbyAddressesAction as jest.Mock;

const event = (
  id: string,
  title: string,
  place: Partial<ResultEvent>
): ResultEvent => ({
  id,
  title,
  datetime: null,
  endDatetime: null,
  category: "BIBLE_STUDY",
  addressId: null,
  atChurch: true,
  church: { name: "St Mark", addressId: "a-church" },
  ...place,
});

const events = [
  event("e1", "Held at the church", {}),
  event("e2", "Held in a park", { atChurch: false, addressId: "a-park" }),
  event("e3", "Held far away", { atChurch: false, addressId: "a-far" }),
];
const churches: ResultChurch[] = [
  {
    id: "c1",
    name: "St Mark Church",
    addressId: "a-church",
    address: { suburb: "Sydney", city: "Sydney" },
  },
  {
    id: "c2",
    name: "St Far Church",
    addressId: "a-far",
    address: { suburb: null, city: "Newcastle" },
  },
];

const setup = () =>
  render(
    <SearchResults
      params={{ q: "st", type: "all", following: false }}
      isAuthenticated={false}
      events={events}
      churches={churches}
    />
  );

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  position.mockResolvedValue({
    coords: { latitude: -33.87, longitude: 151.2 },
  });
  distances.mockResolvedValue({
    church: null,
    metres: { "a-church": 2_000, "a-park": 15_400 },
  });
});

it("keeps to what is within reach, with how far each is", async () => {
  setup();
  expect(await screen.findByText("Held in a park")).toBeInTheDocument();
  expect(screen.getByText("Held at the church")).toBeInTheDocument();
  expect(screen.queryByText("Held far away")).not.toBeInTheDocument();
  expect(screen.getByText("15 km")).toBeInTheDocument();
  expect(screen.getByText("Events")).toBeInTheDocument();
  expect(screen.getByText("St Mark Church")).toBeInTheDocument();
  expect(screen.queryByText("St Far Church")).not.toBeInTheDocument();
  expect(screen.getByText("Sydney, Sydney · 2 km")).toBeInTheDocument();
  // Only where what was found is.
  expect(distances).toHaveBeenCalledWith(
    { origin: { latitude: -33.87, longitude: 151.2 }, radius: 100 },
    ["a-church", "a-park", "a-far"]
  );
});

it("shows everything found when looking anywhere", async () => {
  setup();
  await screen.findByText("Held in a park");
  await userEvent.click(screen.getByRole("button", { name: /Location/ }));
  const sheet = await screen.findByRole("dialog");
  await userEvent.click(within(sheet).getByRole("radio", { name: "Anywhere" }));
  expect(await screen.findByText("Held far away")).toBeInTheDocument();
  expect(screen.getByText("St Far Church")).toBeInTheDocument();
  expect(screen.queryByText("15 km")).not.toBeInTheDocument();
});

it("suggests looking further when nothing is within reach", async () => {
  distances.mockResolvedValue({ church: null, metres: {} });
  setup();
  expect(
    await screen.findByText("Nothing within 100 km. Try looking further away.")
  ).toBeInTheDocument();
});
