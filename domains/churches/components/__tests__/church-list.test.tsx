import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Geolocation } from "@capacitor/geolocation";
import { ChurchList } from "@/domains/churches/components/church-list";
import { nearbyChurchesAction } from "@/domains/locations/actions/nearby";

jest.mock("@capacitor/geolocation", () => ({
  Geolocation: { getCurrentPosition: jest.fn() },
}));
jest.mock("@/domains/locations/actions/nearby", () => ({
  nearbyChurchesAction: jest.fn(),
  churchesToMeasureFromAction: jest.fn().mockResolvedValue([]),
}));
jest.mock("@/domains/churches/components/follow-button", () => ({
  FollowButton: ({
    churchId,
    isFollowing,
  }: {
    churchId: string;
    isFollowing: boolean;
  }) => (
    <span data-testid={`follow-${churchId}`}>
      {isFollowing ? "Following" : "Follow"}
    </span>
  ),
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
const nearby = nearbyChurchesAction as jest.Mock;

const churches = [
  {
    id: "ch-1",
    name: "Grace Church",
    photoUrl: null,
    address: { suburb: "Guildford", city: "Sydney" },
  },
  {
    id: "ch-2",
    name: "Hope Church",
    photoUrl: null,
    address: null,
  },
  {
    id: "ch-3",
    name: "Far Church",
    photoUrl: null,
    address: { suburb: null, city: "Newcastle" },
  },
];

const list = (props: Partial<Parameters<typeof ChurchList>[0]> = {}) => (
  <ChurchList
    churches={churches}
    followedIds={["ch-2"]}
    isAuthenticated={true}
    {...props}
  />
);

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  position.mockResolvedValue({
    coords: { latitude: -33.87, longitude: 151.2 },
  });
  // Nearest first; Far Church is out of reach.
  nearby.mockResolvedValue({
    church: null,
    items: [
      { id: "ch-2", distance: 3_000 },
      { id: "ch-1", distance: 21_000 },
    ],
  });
});

describe("ChurchList", () => {
  it("opens on the churches nearby, nearest first, with their follow state", async () => {
    render(list());
    expect(await screen.findByText("Hope Church")).toBeInTheDocument();
    const names = screen.getAllByText(/Church$/).map((el) => el.textContent);
    expect(names).toEqual(["Hope Church", "Grace Church"]);
    expect(screen.queryByText("Far Church")).not.toBeInTheDocument();
    expect(screen.getByText("Guildford, Sydney · 21 km")).toBeInTheDocument();
    expect(screen.getByTestId("follow-ch-1")).toHaveTextContent("Follow");
    expect(screen.getByTestId("follow-ch-2")).toHaveTextContent("Following");
  });

  it("lists every church when looking anywhere", async () => {
    render(list());
    await screen.findByText("Hope Church");
    await userEvent.click(screen.getByRole("button", { name: /Location/ }));
    const sheet = await screen.findByRole("dialog");
    await userEvent.click(
      within(sheet).getByRole("radio", { name: "Anywhere" })
    );
    expect(await screen.findByText("Far Church")).toBeInTheDocument();
    expect(screen.getByText("Grace Church")).toBeInTheDocument();
  });

  it("keeps to followed churches when Following is on", async () => {
    render(list());
    await screen.findByText("Grace Church");
    await userEvent.click(screen.getByRole("button", { name: "Following" }));
    expect(screen.queryByText("Grace Church")).not.toBeInTheDocument();
    expect(screen.getByText("Hope Church")).toBeInTheDocument();
  });

  it("says so when following no churches nearby", async () => {
    render(list({ followedIds: [] }));
    await screen.findByText("Grace Church");
    await userEvent.click(screen.getByRole("button", { name: "Following" }));
    expect(
      screen.getByText("You're not following any churches within 100 km")
    ).toBeInTheDocument();
  });

  it("offers guests no Following chip", async () => {
    render(list({ isAuthenticated: false }));
    await screen.findByText("Grace Church");
    expect(
      screen.queryByRole("button", { name: "Following" })
    ).not.toBeInTheDocument();
  });
});
