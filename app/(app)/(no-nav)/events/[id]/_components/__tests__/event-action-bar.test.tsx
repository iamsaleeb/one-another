import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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
jest.mock("../questions-form", () => ({ QuestionsForm: () => null }));

function deferred<T>() {
  let resolve: (v: T) => void = () => {};
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

function renderBar(props: { isRegistered?: boolean } = {}) {
  return render(
    <EventActionBar
      eventId="ev-1"
      eventTitle="Youth Night"
      requiresRegistration={true}
      isRegistered={props.isRegistered ?? false}
      isSaved={false}
      series={null}
      isFollowingSeries={false}
      userName="Sam Lee"
      capacity={10}
      spotsUsed={3}
      collectPhone={false}
      collectNotes={false}
      isAuthenticated={true}
      partialDays={[]}
    />
  );
}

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
    renderBar({ isRegistered: true });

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
    renderBar({ isRegistered: true });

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
