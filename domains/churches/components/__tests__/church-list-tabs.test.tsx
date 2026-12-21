import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ChurchListTabs } from "@/domains/churches/components/church-list-tabs";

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

jest.mock("@/domains/churches/components/near-churches", () => ({
  NearChurches: () => <div data-testid="near" />,
}));

jest.mock("lucide-react", () => ({ Church: () => null, MapPin: () => null }));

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
];

describe("ChurchListTabs", () => {
  it("shows every church on the All tab with its follow state", () => {
    render(
      <ChurchListTabs
        churches={churches}
        followedIds={["ch-2"]}
        isAuthenticated={true}
      />
    );
    expect(screen.getByText("Grace Church")).toBeInTheDocument();
    expect(screen.getByText("Hope Church")).toBeInTheDocument();
    expect(screen.getByText("Guildford, Sydney")).toBeInTheDocument();
    expect(screen.getByTestId("follow-ch-1")).toHaveTextContent("Follow");
    expect(screen.getByTestId("follow-ch-2")).toHaveTextContent("Following");
  });

  it("shows only followed churches on the Following tab", async () => {
    render(
      <ChurchListTabs
        churches={churches}
        followedIds={["ch-2"]}
        isAuthenticated={true}
      />
    );
    await userEvent.click(screen.getByRole("tab", { name: "Following" }));
    const panel = screen.getByRole("tabpanel", { name: "Following" });
    expect(within(panel).queryByText("Grace Church")).not.toBeInTheDocument();
    expect(within(panel).getByText("Hope Church")).toBeInTheDocument();
  });

  it("shows an empty message when following no churches", async () => {
    render(
      <ChurchListTabs
        churches={churches}
        followedIds={[]}
        isAuthenticated={true}
      />
    );
    await userEvent.click(screen.getByRole("tab", { name: "Following" }));
    expect(
      screen.getByText("You're not following any churches yet")
    ).toBeInTheDocument();
  });

  it("offers guests no Following tab and lists every church", () => {
    render(
      <ChurchListTabs
        churches={churches}
        followedIds={[]}
        isAuthenticated={false}
      />
    );
    expect(
      screen.queryByRole("tab", { name: "Following" })
    ).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Near me" })).toBeInTheDocument();
    expect(screen.getByText("Grace Church")).toBeInTheDocument();
    expect(screen.getByText("Hope Church")).toBeInTheDocument();
  });

  it("lists churches by distance on the Near me tab", async () => {
    render(
      <ChurchListTabs
        churches={churches}
        followedIds={[]}
        isAuthenticated={false}
      />
    );
    await userEvent.click(screen.getByRole("tab", { name: "Near me" }));
    expect(screen.getByTestId("near")).toBeInTheDocument();
  });

});
