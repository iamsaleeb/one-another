import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { removePersonAction } from "@/domains/access-requests/actions/requests";
import type { Person } from "@/domains/access-requests/dal/people";
import { HelpersTabs } from "../helpers-tabs";
import type { HelperRequest } from "../helper-summary-row";

jest.mock("@/domains/access-requests/actions/requests", () => ({
  removePersonAction: jest.fn(),
}));

jest.mock("@/domains/moderation/actions/reports", () => ({
  submitReportAction: jest.fn(),
}));

const request = (over: Partial<HelperRequest>): HelperRequest => ({
  id: "r1",
  grantedRole: null,
  message: null,
  createdAt: new Date(),
  status: "PENDING",
  requester: { name: "Mary Girgis", image: null },
  ...over,
});

const person = (over: Partial<Person>): Person => ({
  userId: "u1",
  name: "Mary Girgis",
  image: null,
  role: "EVENT_EDITOR",
  requestId: null,
  ...over,
});

function show(over: Partial<React.ComponentProps<typeof HelpersTabs>>) {
  render(
    <HelpersTabs
      resourceType="EVENT"
      resourceId="e1"
      people={[]}
      pendingRequests={[]}
      resolvedRequests={[]}
      basePath="/events/e1/helpers"
      userId="me"
      {...over}
    />
  );
}

beforeEach(() => jest.clearAllMocks());

describe("HelpersTabs", () => {
  it("opens on the requests waiting, each a row that links to it", () => {
    show({ pendingRequests: [request({ message: "Happy to cook" })] });
    expect(screen.getByRole("tab", { name: "Requests 1" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByRole("link")).toHaveAttribute(
      "href",
      "/events/e1/helpers/r1"
    );
    expect(
      screen.getByText("Wants to help · Happy to cook")
    ).toBeInTheDocument();
  });

  it("keeps approved requests out of history: they show as people", async () => {
    show({
      people: [person({ requestId: "a" })],
      resolvedRequests: [
        request({ id: "a", status: "APPROVED", grantedRole: "EVENT_EDITOR" }),
        request({ id: "d", status: "DENIED" }),
      ],
    });
    expect(screen.getByText("Event Editor")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: "History" }));
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByText("Denied")).toBeInTheDocument();
  });

  it("says who else runs it when nobody has a role on it", () => {
    show({});
    expect(screen.getByText("No one has a role here yet")).toBeInTheDocument();
    expect(screen.getByText(/Admins of its Church/)).toBeInTheDocument();
  });
});

describe("a person's row", () => {
  const removeButton = () => screen.queryByRole("button", { name: /^Remove/ });

  it("leads to the request that gave the role, to revoke it there", () => {
    show({ people: [person({ requestId: "r9" })] });
    expect(screen.getByRole("link")).toHaveAttribute(
      "href",
      "/events/e1/helpers/r9"
    );
    expect(removeButton()).not.toBeInTheDocument();
  });

  it("offers no way to remove yourself, even through your request", () => {
    show({ people: [person({ userId: "me", requestId: "r9" })] });
    expect(screen.getByText("Event Editor · You")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(removeButton()).not.toBeInTheDocument();
  });

  it("offers no way to remove a Church Admin", () => {
    show({
      resourceType: "CHURCH",
      people: [person({ role: "CHURCH_ADMIN" })],
    });
    expect(screen.getByText("Church Admin")).toBeInTheDocument();
    expect(removeButton()).not.toBeInTheDocument();
  });

  async function remove() {
    show({ people: [person({})] });
    await userEvent.click(
      screen.getByRole("button", { name: "Remove Mary Girgis" })
    );
    const dialog = screen.getByRole("alertdialog");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Remove" })
    );
    expect(removePersonAction).toHaveBeenCalledWith({
      resourceType: "EVENT",
      resourceId: "e1",
      userId: "u1",
    });
    return dialog;
  }

  it("removes a role given directly, once confirmed", async () => {
    jest.mocked(removePersonAction).mockResolvedValue({});
    const dialog = await remove();
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
  });

  it("stays open and says why when it fails", async () => {
    jest.mocked(removePersonAction).mockResolvedValue({ error: "Too late" });
    const dialog = await remove();
    expect(await within(dialog).findByText("Too late")).toBeInTheDocument();
  });
});
