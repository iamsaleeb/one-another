import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type {
  Collects,
  StoredRegistration,
} from "@/domains/events/registration/rules";
import { mockSelectSupport } from "@/test/radix";
import { EventActionBar } from "../event-action-bar";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }),
  unstable_rethrow: jest.fn(),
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
const mockSave = jest.fn();
const mockUnsave = jest.fn();
jest.mock("@/domains/events/actions/save", () => ({
  saveEventAction: (...args: unknown[]) => mockSave(...args),
  unsaveEventAction: (...args: unknown[]) => mockUnsave(...args),
}));
const mockFollowSeries = jest.fn();
const mockUnfollowSeries = jest.fn();
jest.mock("@/domains/series/actions/series", () => ({
  followSeriesAction: (...args: unknown[]) => mockFollowSeries(...args),
  unfollowSeriesAction: (...args: unknown[]) => mockUnfollowSeries(...args),
}));
const mockOfferPush = jest.fn();
jest.mock("@/domains/notifications/lib/push-permission", () => ({
  offerPush: () => mockOfferPush(),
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
    DrawerBody: Pass,
    DrawerFooter: Pass,
    DrawerTitle: Pass,
    DrawerDescription: Pass,
  };
});

// Its rolling digits, as plain text.
jest.mock("@animate-ui/react/primitives/texts/sliding-number", () => ({
  SlidingNumber: ({ number }: { number: number }) => number,
}));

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
  days: [],
  questions: [],
};

const EMPTY: StoredRegistration = {
  selectedDays: [],
  responses: {},
};

interface BarProps {
  collects?: Collects;
  registration?: StoredRegistration | null;
  profilePhone?: string;
  isCancelled?: boolean;
  requiresRegistration?: boolean;
  isSaved?: boolean;
  series?: { id: string; name: string } | null;
  isFollowingSeries?: boolean;
  mayFollowSeries?: boolean;
}

const bar = ({
  collects = NOTHING,
  registration = null,
  profilePhone,
  isCancelled,
  requiresRegistration = true,
  isSaved = false,
  series = null,
  isFollowingSeries = false,
  mayFollowSeries = series !== null && !isCancelled,
}: BarProps = {}) => (
  <EventActionBar
    eventId="ev-1"
    eventTitle="Youth Night"
    requiresRegistration={requiresRegistration}
    collects={collects}
    registration={registration}
    isSaved={isSaved}
    series={series}
    isFollowingSeries={isFollowingSeries}
    userName="Sam Lee"
    profilePhone={profilePhone}
    capacity={10}
    spotsUsed={3}
    userId="u1"
    decisions={{
      mayJoin: requiresRegistration && !isCancelled,
      mayLeave: requiresRegistration,
      maySave: !isCancelled,
      mayUnsave: true,
      mayFollowSeries,
    }}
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

    await act(async () => pending.resolve({ success: true }));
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

  it("reopens the drawer when registering can't reach the server", async () => {
    mockRegister.mockRejectedValue(new TypeError("Failed to fetch"));
    renderBar();

    await userEvent.click(screen.getByRole("button", { name: "Register" }));
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Register",
      })
    );

    expect(
      await screen.findByText("Check your connection and try again.")
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("stays registered when cancelling can't reach the server", async () => {
    mockUnattend.mockRejectedValue(new TypeError("Failed to fetch"));
    renderBar({ registration: EMPTY });

    await userEvent.click(screen.getByRole("button", { name: /registered/i }));
    await userEvent.click(
      screen.getByRole("button", { name: "Cancel registration" })
    );

    await waitFor(() =>
      expect(mockToastError).toHaveBeenCalledWith(
        "Check your connection and try again."
      )
    );
    expect(
      await screen.findByRole("button", { name: /registered/i })
    ).toBeEnabled();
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

    await act(async () => pending.resolve({}));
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
    questions: [
      {
        id: "phone",
        type: "PHONE",
        label: "Phone number",
        options: [],
        required: false,
      },
      {
        id: "driving",
        type: "YES_NO",
        label: "Driving?",
        options: [],
        required: false,
      },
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
    responses: {
      phone: { answer: "0491 570 006", fileUrl: null },
      driving: { answer: "true", fileUrl: null },
      q1: { answer: "St Mark's", fileUrl: null },
    },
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
    await click("Continue");
    await click("Save changes");

    await waitFor(() => expect(mockRegister).toHaveBeenCalledTimes(1));
    expect(mockRegister).toHaveBeenCalledWith("ev-1", {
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
    await click("Continue");
    await clickInDrawer("Register");

    expect(
      await screen.findByText("This field is required.")
    ).toBeInTheDocument();
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it("drops an answer's error once it is answered", async () => {
    renderBar({ collects });
    await click("Register");
    await click("Continue");
    await click("Continue");
    await clickInDrawer("Register");
    expect(
      await screen.findByText("This field is required.")
    ).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText(/Which church/), "G");
    expect(
      screen.queryByText("This field is required.")
    ).not.toBeInTheDocument();
  });

  it("keeps the answers when registering is refused", async () => {
    mockRegister.mockResolvedValue({ error: "This event is full." });
    renderBar({ collects });

    await click("Register");
    await userEvent.type(screen.getByLabelText("Phone number"), "0491");
    await click("Continue");
    await click("Continue");
    await userEvent.type(screen.getByLabelText(/Which church/), "Grace");
    await clickInDrawer("Register");

    expect(await screen.findByText("This event is full.")).toBeInTheDocument();
    expect(screen.getByLabelText("Phone number")).toHaveValue("0491");
    // Held as "Loading" until the refused save has settled.
    await userEvent.click(
      await screen.findByRole("button", { name: "Continue" })
    );
    await click("Continue");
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

  it("can only be left once the Event is cancelled", async () => {
    const pending = deferred<object>();
    mockUnattend.mockReturnValue(pending.promise);
    renderBar({ collects, registration, isCancelled: true });

    await click(/registered/i);
    expect(
      screen.queryByRole("button", { name: "Edit registration" })
    ).not.toBeInTheDocument();
    await click("Cancel registration");

    expect(mockUnattend).toHaveBeenCalledWith("ev-1");
    // Gone at once, with no way to register again.
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    await act(async () => pending.resolve({}));
  });

  it("offers nothing on a cancelled Event to a user who isn't registered", () => {
    renderBar({ collects, isCancelled: true });
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("has nothing to edit where nothing is collected", async () => {
    renderBar({ registration: EMPTY });
    await click(/registered/i);
    expect(
      screen.queryByRole("button", { name: "Edit registration" })
    ).not.toBeInTheDocument();
  });

  it("starts a new Registration with the profile's phone number", async () => {
    renderBar({ collects, profilePhone: "0400 000 000" });

    await click("Register");

    expect(screen.getByLabelText("Phone number")).toHaveValue("0400 000 000");
  });
});

describe("EventActionBar — a cancelled Event the user saved", () => {
  const saved = () => screen.getByRole("button", { name: "Saved" });
  const cancelled = { isCancelled: true, isSaved: true };

  it.each([true, false])(
    "can be unsaved (takes registrations: %s)",
    async (requiresRegistration) => {
      const pending = deferred<object>();
      mockUnsave.mockReturnValue(pending.promise);
      renderBar({ ...cancelled, requiresRegistration });

      await userEvent.click(saved());

      expect(mockUnsave).toHaveBeenCalledWith("ev-1");
      // Gone at once, with no way to save it again.
      expect(screen.queryByRole("button")).not.toBeInTheDocument();
      await act(async () => pending.resolve({}));
    }
  );

  it("keeps following its Series", async () => {
    mockUnsave.mockResolvedValue({});
    renderBar({
      ...cancelled,
      series: { id: "s1", name: "Bible study" },
      isFollowingSeries: true,
    });

    await userEvent.click(saved());

    expect(mockUnsave).toHaveBeenCalledWith("ev-1");
    expect(mockUnfollowSeries).not.toHaveBeenCalled();
  });

  it("says so when unsaving fails, and stays saved", async () => {
    mockUnsave.mockResolvedValue({ error: "Could not remove it." });
    renderBar(cancelled);

    await userEvent.click(saved());

    await waitFor(() =>
      expect(mockToastError).toHaveBeenCalledWith("Could not remove it.")
    );
    expect(await screen.findByRole("button", { name: "Saved" })).toBeEnabled();
  });

  it("can also be left by someone registered", () => {
    renderBar({ ...cancelled, registration: EMPTY });

    expect(saved()).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Registered" })
    ).toBeInTheDocument();
  });

  it("offers nothing to someone who only follows its Series", () => {
    renderBar({
      isCancelled: true,
      requiresRegistration: false,
      series: { id: "s1", name: "Bible study" },
      isFollowingSeries: true,
    });

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("EventActionBar — a Live session of a cancelled Series", () => {
  const session = {
    series: { id: "s1", name: "Bible study" },
    mayFollowSeries: false,
  };

  beforeEach(() => {
    mockSelectSupport();
    mockSave.mockResolvedValue({});
    mockUnfollowSeries.mockResolvedValue({});
  });

  it("is saved on its own", async () => {
    renderBar({ ...session, requiresRegistration: false });

    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(mockSave).toHaveBeenCalledWith("ev-1"));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("offers only itself beside Register", async () => {
    renderBar(session);

    await userEvent.click(screen.getByRole("button", { name: "Save options" }));

    expect(await screen.findByRole("menuitem")).toHaveTextContent("Save");
    expect(screen.queryByRole("menuitemradio")).not.toBeInTheDocument();
  });

  it("still lets a follower keep just this session", async () => {
    renderBar({
      ...session,
      requiresRegistration: false,
      isFollowingSeries: true,
    });

    await userEvent.click(
      screen.getByRole("button", { name: "Saved all sessions" })
    );
    await userEvent.click(
      await screen.findByRole("menuitemradio", { name: "This session" })
    );

    await waitFor(() => expect(mockUnfollowSeries).toHaveBeenCalledWith("s1"));
    expect(mockSave).toHaveBeenCalledWith("ev-1");
  });
});

describe("EventActionBar — offering pushes", () => {
  const click = (name: string | RegExp) =>
    userEvent.click(screen.getByRole("button", { name }));
  const register = async () => {
    await click("Register");
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Register",
      })
    );
  };

  beforeEach(() => {
    mockSave.mockResolvedValue({});
    mockUnsave.mockResolvedValue({});
    mockFollowSeries.mockResolvedValue({});
    mockUnfollowSeries.mockResolvedValue({});
    mockUnattend.mockResolvedValue({});
  });

  it("offers them once a registration is accepted", async () => {
    const pending = deferred<object>();
    mockRegister.mockReturnValue(pending.promise);
    renderBar();

    await register();
    expect(mockOfferPush).not.toHaveBeenCalled();
    await act(async () => pending.resolve({ success: true }));

    expect(mockOfferPush).toHaveBeenCalledTimes(1);
  });

  it("does not when registering is refused", async () => {
    mockRegister.mockResolvedValue({ error: "This event is full." });
    renderBar();

    await register();

    expect(await screen.findByText("This event is full.")).toBeInTheDocument();
    expect(mockOfferPush).not.toHaveBeenCalled();
  });

  it("does not on changing or cancelling a registration", async () => {
    mockRegister.mockResolvedValue({ success: true });
    renderBar({
      collects: {
        ...NOTHING,
        questions: [
          {
            id: "phone",
            type: "PHONE",
            label: "Phone number",
            options: [],
            required: false,
          },
        ],
      },
      registration: EMPTY,
    });

    await click(/registered/i);
    await click("Edit registration");
    await click("Save changes");
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
    expect(mockRegister).toHaveBeenCalledTimes(1);

    await click(/registered/i);
    await click("Cancel registration");
    await waitFor(() => expect(mockUnattend).toHaveBeenCalledTimes(1));

    expect(mockOfferPush).not.toHaveBeenCalled();
  });

  it("offers them once an Event is saved", async () => {
    renderBar({ requiresRegistration: false });

    await click("Save");

    expect(mockSave).toHaveBeenCalledWith("ev-1");
    await waitFor(() => expect(mockOfferPush).toHaveBeenCalledTimes(1));
  });

  it("offers them once every session is saved", async () => {
    // The menu needs the same of jsdom.
    mockSelectSupport();
    renderBar({
      requiresRegistration: false,
      series: { id: "s1", name: "Bible Study" },
    });

    await click("Save");
    await userEvent.click(
      await screen.findByRole("menuitemradio", { name: /All sessions/ })
    );

    await waitFor(() => expect(mockOfferPush).toHaveBeenCalledTimes(1));
    expect(mockFollowSeries).toHaveBeenCalledWith("s1");
  });

  it("does not when all sessions are cut down to one already joined", async () => {
    mockSelectSupport();
    renderBar({
      registration: EMPTY,
      series: { id: "s1", name: "Bible Study" },
      isFollowingSeries: true,
    });

    await click("Save options: all sessions saved");
    await userEvent.click(
      await screen.findByRole("menuitemradio", { name: "This session" })
    );

    await waitFor(() => expect(mockUnfollowSeries).toHaveBeenCalledWith("s1"));
    expect(mockOfferPush).not.toHaveBeenCalled();
  });

  it("does not when the save is refused", async () => {
    mockSave.mockResolvedValue({ error: "Event not found." });
    renderBar({ requiresRegistration: false });

    await click("Save");

    await waitFor(() =>
      expect(mockToastError).toHaveBeenCalledWith("Event not found.")
    );
    expect(mockOfferPush).not.toHaveBeenCalled();
  });

  it("does not when a save is removed", async () => {
    renderBar({ requiresRegistration: false, isSaved: true });

    await click("Saved");

    await waitFor(() => expect(mockUnsave).toHaveBeenCalledWith("ev-1"));
    expect(mockOfferPush).not.toHaveBeenCalled();
  });
});
