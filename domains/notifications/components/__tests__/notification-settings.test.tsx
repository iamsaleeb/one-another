import { render as baseRender, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NotificationSettings } from "@/domains/notifications/components/notification-settings";
import type { NotificationPreferenceMap } from "@/domains/notifications/actions/notifications";
import { notificationTypes, REGISTRY } from "@/domains/notifications/registry";

jest.mock("@/lib/db", () => ({ prisma: {} }));

const mockUpdatePreference = jest.fn().mockResolvedValue({});

jest.mock("@/domains/notifications/actions/notifications", () => ({
  updateNotificationPreferenceAction: (...args: unknown[]) =>
    mockUpdatePreference(...args),
}));

const enabledPreferences: NotificationPreferenceMap = {
  EVENT_REMINDER: { enabled: true, config: { hoursBeforeEvent: 2 } },
  NEW_SERIES_SESSION: { enabled: true, config: undefined },
  EVENT_CANCELLED: { enabled: true, config: undefined },
  EVENT_CHANGED: { enabled: true, config: undefined },
  EVENT_BACK_ON: { enabled: true, config: undefined },
  SERIES_CANCELLED: { enabled: true, config: undefined },
  SERIES_BACK_ON: { enabled: true, config: undefined },
  CHURCH_NEW_EVENTS: { enabled: true, config: undefined },
  EVENT_REGISTRATIONS: { enabled: false, config: undefined },
  ROLE_REQUEST_RECEIVED: { enabled: true, config: undefined },
  ROLE_REQUEST_OUTCOME: { enabled: true, config: undefined },
  ROLE_GRANTED: { enabled: true, config: undefined },
  ROLE_REMOVED: { enabled: true, config: undefined },
  NUDGE_SAVED_NOT_JOINED: { enabled: true, config: undefined },
  NUDGE_DRAFT_UNPUBLISHED: { enabled: true, config: undefined },
  NUDGE_REQUESTS_WAITING: { enabled: true, config: undefined },
  NUDGE_GET_STARTED: { enabled: true, config: undefined },
  CONTENT_REMOVED: { enabled: true, config: undefined },
  CONTENT_REPORTED: { enabled: true, config: undefined },
};

// What the page passes: the registry's list.
const render = (ui: { preferences: NotificationPreferenceMap }) =>
  baseRender(<NotificationSettings types={notificationTypes()} {...ui} />);

// Opening a card scrolls the page back while Motion measures it; jsdom cannot.
beforeAll(() => {
  window.scrollTo = jest.fn();
});
beforeEach(() => jest.clearAllMocks());

describe("NotificationSettings", () => {
  it("renders a row for each notification type", () => {
    render({ preferences: enabledPreferences });

    expect(screen.getByText("Event Reminders")).toBeInTheDocument();
    expect(screen.getByText("New Series Sessions")).toBeInTheDocument();
    expect(screen.getByText("Event Cancellations")).toBeInTheDocument();
  });

  it("labels each row from the registry", () => {
    baseRender(
      <NotificationSettings
        types={notificationTypes({ platformAdmin: true })}
        preferences={enabledPreferences}
      />
    );

    for (const { label } of Object.values(REGISTRY))
      expect(screen.getByText(label)).toBeInTheDocument();
  });

  it("lists types under their group headings in order", () => {
    render({ preferences: enabledPreferences });

    const groups = screen.getAllByRole("group", {
      name: /^(Your|Churches|Events)/,
    });
    const expected = [
      [
        "Your events",
        [
          "Event Reminders",
          "Event Cancellations",
          "Event Changes",
          "Events Back On",
          "Saved Event Reminders",
        ],
      ],
      [
        "Churches you follow & series you save",
        ["New Series Sessions", "New Church Events", "Getting Started"],
      ],
      [
        "Events you run",
        [
          "Role Requests Received",
          "Unpublished Drafts",
          "Requests Still Waiting",
          "New Registrations",
        ],
      ],
      ["Your roles", ["Role Request Outcomes", "New Roles", "Removed Roles"]],
    ] as const;
    expect(groups).toHaveLength(expected.length);
    expected.forEach(([heading, labels], i) => {
      expect(groups[i]).toHaveAccessibleName(heading);
      for (const label of labels)
        expect(within(groups[i]!).getByText(label)).toBeInTheDocument();
    });
  });

  it("shows the platform's own types only to platform admins", () => {
    const { rerender } = baseRender(
      <NotificationSettings
        types={notificationTypes()}
        preferences={enabledPreferences}
      />
    );
    expect(screen.queryByText("Platform")).not.toBeInTheDocument();

    rerender(
      <NotificationSettings
        types={notificationTypes({ platformAdmin: true })}
        preferences={enabledPreferences}
      />
    );
    expect(screen.getByText("Platform")).toBeInTheDocument();
    expect(screen.getByText("Reports")).toBeInTheDocument();
  });

  it("renders no heading for a group with no types", () => {
    baseRender(
      <NotificationSettings
        types={notificationTypes().filter((t) => t.group !== "roles")}
        preferences={enabledPreferences}
      />
    );

    expect(screen.queryByText("Your roles")).not.toBeInTheDocument();
  });

  it("renders a switch for each notification type", () => {
    render({ preferences: enabledPreferences });

    expect(screen.getAllByRole("switch")).toHaveLength(18);
  });

  it("renders the timing select when EVENT_REMINDER is enabled", () => {
    render({ preferences: enabledPreferences });

    expect(screen.getByText("How far in advance")).toBeInTheDocument();
  });

  it("hides the timing select when EVENT_REMINDER is disabled", () => {
    const disabledReminder: NotificationPreferenceMap = {
      ...enabledPreferences,
      EVENT_REMINDER: { enabled: false, config: { hoursBeforeEvent: 2 } },
    };
    render({ preferences: disabledReminder });

    expect(screen.queryByText("How far in advance")).not.toBeInTheDocument();
  });

  it("calls updateNotificationPreferenceAction when a switch is toggled", async () => {
    const user = userEvent.setup();
    render({ preferences: enabledPreferences });

    const switches = screen.getAllByRole("switch");
    await user.click(switches[1]!);

    expect(mockUpdatePreference).toHaveBeenCalled();
  });

  it("calls updateNotificationPreferenceAction with the new hoursBeforeEvent when timing select changes", async () => {
    const user = userEvent.setup();
    render({ preferences: enabledPreferences });

    const select = screen.getByRole("combobox");
    await user.selectOptions(select, "4");

    expect(mockUpdatePreference).toHaveBeenCalledWith(
      "EVENT_REMINDER",
      true,
      expect.objectContaining({ hoursBeforeEvent: 4 })
    );
  });

  it("renders descriptions for each notification type", () => {
    render({ preferences: enabledPreferences });

    expect(
      screen.getByText(
        "Get notified before an event you're going to or saved starts"
      )
    ).toBeInTheDocument();
    for (const change of ["changes time or place", "is cancelled"])
      expect(
        screen.getByText(
          `Get notified when an event you're going to or saved ${change}`
        )
      ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Get notified when a cancelled event you're going to or saved is back on"
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Get notified when a new session is added to a series you've saved"
      )
    ).toBeInTheDocument();
  });
});
