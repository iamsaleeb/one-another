import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type {
  Collects,
  StoredRegistration,
} from "@/domains/events/registration/rules";
import { EventActionBar } from "../event-action-bar";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }),
}));

const mockToastError = jest.fn();
jest.mock("sonner", () => ({
  toast: { error: (...args: unknown[]) => mockToastError(...args) },
}));

const mockRegister = jest.fn();
const mockUnattend = jest.fn();
jest.mock("@/domains/events/actions/attendance", () => ({
  registerEventAction: (...args: unknown[]) => mockRegister(...args),
  unattendEventAction: (...args: unknown[]) => mockUnattend(...args),
}));
jest.mock("@/domains/events/actions/save", () => ({
  saveEventAction: jest.fn(),
  unsaveEventAction: jest.fn(),
}));
jest.mock("@/domains/series/actions/series", () => ({
  followSeriesAction: jest.fn(),
  unfollowSeriesAction: jest.fn(),
}));

// vaul needs layout APIs jsdom lacks; an open drawer is just its content.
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
    DrawerFooter: Pass,
    DrawerTitle: Pass,
    DrawerDescription: Pass,
  };
});

jest.mock("../attendees-drawer", () => ({ AttendeesDrawer: () => null }));
// Only file uploads need these; the questions themselves are real.
jest.mock("@vercel/blob/client", () => ({ upload: jest.fn() }));
jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null }) }));

function deferred<T>() {
  let resolve: (v: T) => void = () => {};
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

const NOTHING: Collects = {
  phone: false,
  notes: false,
  days: [],
  questions: [],
};

const EMPTY: StoredRegistration = {
  phone: null,
  notes: null,
  selectedDays: [],
  responses: {},
};

interface BarProps {
  collects?: Collects;
  registration?: StoredRegistration | null;
}

const bar = ({ collects = NOTHING, registration = null }: BarProps = {}) => (
  <EventActionBar
    eventId="ev-1"
    eventTitle="Youth Night"
    requiresRegistration={true}
    collects={collects}
    registration={registration}
    isSaved={false}
    series={null}
    isFollowingSeries={false}
    userName="Sam Lee"
    capacity={10}
    spotsUsed={3}
    isAuthenticated={true}
  />
);

const renderBar = (props?: BarProps) => render(bar(props));

beforeEach(() => jest.clearAllMocks());

describe("EventActionBar — optimistic registration", () => {
  it("shows Registered and takes a spot before the server answers", async () => {
    const pending = deferred<object>();
    mockRegister.mockReturnValue(pending.promise);
    renderBar();

    await userEvent.click(screen.getByRole("button", { name: "Register" }));
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Register",
      })
    );

    expect(mockRegister).toHaveBeenCalledWith("ev-1", expect.anything());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const registered = screen.getByRole("button", { name: /registered/i });
    expect(registered).toBeDisabled();
    expect(screen.getByText("6 / 10 spots")).toBeInTheDocument();

    pending.resolve({ success: true });
  });

  it("reopens the drawer with the error when registering fails", async () => {
    mockRegister.mockResolvedValue({ error: "This event is full." });
    renderBar();

    await userEvent.click(screen.getByRole("button", { name: "Register" }));
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Register",
      })
    );

    expect(await screen.findByText("This event is full.")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(await screen.findByText("7 / 10 spots")).toBeInTheDocument();
  });

  it("shows Register again at once when cancelling", async () => {
    const pending = deferred<object>();
    mockUnattend.mockReturnValue(pending.promise);
    renderBar({ registration: EMPTY });

    await userEvent.click(screen.getByRole("button", { name: /registered/i }));
    await userEvent.click(
      screen.getByRole("button", { name: "Cancel registration" })
    );

    expect(mockUnattend).toHaveBeenCalledWith("ev-1");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Register" })).toBeDisabled();
    expect(screen.getByText("8 / 10 spots")).toBeInTheDocument();

    pending.resolve({});
  });

  it("toasts when cancelling fails", async () => {
    mockUnattend.mockResolvedValue({ error: "Could not cancel." });
    renderBar({ registration: EMPTY });

    await userEvent.click(screen.getByRole("button", { name: /registered/i }));
    await userEvent.click(
      screen.getByRole("button", { name: "Cancel registration" })
    );

    await waitFor(() =>
      expect(mockToastError).toHaveBeenCalledWith("Could not cancel.")
    );
    expect(
      await screen.findByRole("button", { name: /registered/i })
    ).toBeEnabled();
  });
});

describe("EventActionBar — a Registration's details and answers", () => {
  const collects: Collects = {
    ...NOTHING,
    phone: true,
    questions: [
      {
        id: "q1",
        type: "SHORT_TEXT",
        label: "Which church?",
        options: [],
        required: true,
      },
    ],
  };
  const registration: StoredRegistration = {
    ...EMPTY,
    phone: "0491 570 006",
    responses: { q1: { answer: "St Mark's", fileUrl: null } },
  };
  const click = (name: string | RegExp) =>
    userEvent.click(screen.getByRole("button", { name }));
  const clickInDrawer = (name: string) =>
    userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name })
    );

  it("saves an unchanged Registration whole", async () => {
    mockRegister.mockResolvedValue({ success: true });
    renderBar({ collects, registration });

    await click(/registered/i);
    expect(screen.getByText("0491 570 006")).toBeInTheDocument();
    await click("Edit registration");
    await click("Continue");
    await click("Save changes");

    await waitFor(() => expect(mockRegister).toHaveBeenCalledTimes(1));
    expect(mockRegister).toHaveBeenCalledWith("ev-1", {
      phone: "0491 570 006",
      notes: undefined,
      selectedDays: [],
      responses: registration.responses,
    });
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
  });

  it("holds the last question until its required answer is given", async () => {
    renderBar({ collects });

    await click("Register");
    await click("Continue");
    await clickInDrawer("Register");

    expect(
      await screen.findByText("This field is required.")
    ).toBeInTheDocument();
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it("keeps the answers when registering is refused", async () => {
    mockRegister.mockResolvedValue({ error: "This event is full." });
    renderBar({ collects });

    await click("Register");
    await userEvent.type(screen.getByLabelText("Phone number"), "0491");
    await click("Continue");
    await userEvent.type(screen.getByLabelText(/Which church/), "Grace");
    await clickInDrawer("Register");

    expect(await screen.findByText("This event is full.")).toBeInTheDocument();
    expect(screen.getByLabelText("Phone number")).toHaveValue("0491");
    // Held as "Loading" until the refused save has settled.
    await userEvent.click(
      await screen.findByRole("button", { name: "Continue" })
    );
    expect(screen.getByLabelText(/Which church/)).toHaveValue("Grace");
  });

  it("edits what was just registered, not the blank form", async () => {
    const { rerender } = renderBar({ collects });
    rerender(bar({ collects, registration }));

    await click(/registered/i);
    await click("Edit registration");

    expect(screen.getByLabelText("Phone number")).toHaveValue("0491 570 006");
  });

  it("starts blank again after cancelling", async () => {
    const { rerender } = renderBar({ collects, registration });
    rerender(bar({ collects }));

    await click("Register");

    expect(screen.getByLabelText("Phone number")).toHaveValue("");
  });

  it("edits details on an Event with no questions, and nothing where none are collected", async () => {
    const { unmount } = renderBar({
      collects: { ...collects, questions: [] },
      registration,
    });
    await click(/registered/i);
    expect(
      screen.getByRole("button", { name: "Edit registration" })
    ).toBeInTheDocument();
    unmount();

    renderBar({ registration: EMPTY });
    await click(/registered/i);
    expect(
      screen.queryByRole("button", { name: "Edit registration" })
    ).not.toBeInTheDocument();
  });

  it("stops on a phone number that is too long before the questions", async () => {
    renderBar({ collects });

    await click("Register");
    await userEvent.type(screen.getByLabelText("Phone number"), "1".repeat(31));
    await click("Continue");

    expect(screen.getByLabelText("Phone number")).toBeInvalid();
  });
});
