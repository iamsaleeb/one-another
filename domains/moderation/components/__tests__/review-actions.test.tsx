import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const refresh = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
jest.mock("@/domains/moderation/actions/reports", () => ({
  dismissReportsAction: jest.fn(),
  markReportsHandledAction: jest.fn(),
  removeReportedAction: jest.fn(),
  restoreRemovedAction: jest.fn(),
}));

import {
  dismissReportsAction,
  markReportsHandledAction,
  removeReportedAction,
  restoreRemovedAction,
} from "@/domains/moderation/actions/reports";
import type { ReportTarget } from "@/domains/moderation/lib/targets";
import { ReviewActions } from "../review-actions";

const dismiss = dismissReportsAction as jest.Mock;
const handled = markReportsHandledAction as jest.Mock;
const remove = removeReportedAction as jest.Mock;
const restore = restoreRemovedAction as jest.Mock;

const event: ReportTarget = { type: "EVENT", id: "e1" };

function show(
  target: ReportTarget,
  over: Partial<React.ComponentProps<typeof ReviewActions>> = {}
) {
  render(
    <ReviewActions
      target={target}
      hasOpen
      exists
      removed={false}
      inRemovedSeries={null}
      {...over}
    />
  );
}
const buttons = () => screen.queryAllByRole("button").map((b) => b.textContent);
const click = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  refresh.mockReset();
  for (const action of [dismiss, handled, remove, restore])
    action.mockReset().mockResolvedValue({});
});

it.each([
  ["EVENT", ["Dismiss", "Remove"]],
  ["SERIES", ["Dismiss", "Remove"]],
  ["ORGANISER", ["Dismiss", "Mark handled"]],
  ["CHURCH", ["Dismiss", "Mark handled"]],
  ["USER", ["Dismiss", "Mark handled"]],
] as const)("offers what fits a %s", (type, expected) => {
  show({ type, id: "x1" });
  expect(buttons()).toEqual(expected);
});

it("links to an Organiser's edit page", () => {
  show({ type: "ORGANISER", id: "o1" });
  expect(screen.getByRole("link", { name: "Edit" })).toHaveAttribute(
    "href",
    "/organisers/o1/edit"
  );
});

it("only dismisses reports of what is gone", () => {
  show({ type: "ORGANISER", id: "o1" }, { exists: false });
  expect(buttons()).toEqual(["Dismiss"]);
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});

it("offers nothing once nothing is open", () => {
  show(event, { hasOpen: false });
  expect(buttons()).toEqual([]);
});

it("dismisses, and shows the result", async () => {
  show(event);
  await click("Dismiss");
  expect(dismiss).toHaveBeenCalledWith(event);
  await waitFor(() => expect(refresh).toHaveBeenCalled());
});

it("shows what went wrong", async () => {
  handled.mockResolvedValue({ error: "Already handled." });
  show({ type: "CHURCH", id: "c1" });
  await click("Mark handled");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Already handled."
  );
  expect(refresh).not.toHaveBeenCalled();
});

describe("removing", () => {
  it.each([
    [
      "EVENT",
      "Those who run it will see this reason. People attending are not told: cancel the event first if they need to know.",
    ],
    [
      "SERIES",
      "Those who run it will see this reason. People following it are not told.",
    ],
  ] as const)("says who is told about a %s", async (type, text) => {
    show({ type, id: "x1" });
    await click("Remove");
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it("needs a reason, and passes it on", async () => {
    show(event);
    await click("Remove");
    const dialog = within(await screen.findByRole("dialog"));
    await userEvent.click(dialog.getByRole("button", { name: "Remove" }));
    expect(
      await dialog.findByText("Say why it is being removed")
    ).toBeInTheDocument();
    expect(remove).not.toHaveBeenCalled();

    await userEvent.type(dialog.getByLabelText("Reason"), "Not real");
    await userEvent.click(dialog.getByRole("button", { name: "Remove" }));
    await waitFor(() =>
      expect(remove).toHaveBeenCalledWith({ target: event, reason: "Not real" })
    );
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });
});

describe("what is already removed", () => {
  it("can be restored, not removed again", async () => {
    show(event, { hasOpen: false, removed: true });
    expect(buttons()).toEqual(["Restore"]);
    await click("Restore");
    expect(restore).toHaveBeenCalledWith(event);
  });

  it("is restored with its Series, for a session of a removed one", () => {
    show(event, { inRemovedSeries: "s1" });
    expect(buttons()).toEqual(["Dismiss"]);
    expect(
      screen.getByRole("link", { name: "Review the series" })
    ).toHaveAttribute("href", "/manage/reports/series/s1");
  });
});
