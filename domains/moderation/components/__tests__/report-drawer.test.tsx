import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

jest.mock("@/domains/moderation/actions/reports", () => ({
  submitReportAction: jest.fn(),
}));

import { submitReportAction } from "@/domains/moderation/actions/reports";
import { ReportDrawer } from "../report-drawer";
import { ReportPersonButton } from "../report-person-button";

const submit = submitReportAction as jest.Mock;
const target = { type: "EVENT", id: "e1" } as const;

function open() {
  render(
    <ReportDrawer
      open
      onOpenChange={jest.fn()}
      target={target}
      name="Youth Night"
    />
  );
}
const send = () =>
  userEvent.click(screen.getByRole("button", { name: "Send report" }));

beforeEach(() => submit.mockReset().mockResolvedValue({}));

describe("ReportDrawer", () => {
  it("offers every reason", () => {
    open();
    expect(screen.getByRole("dialog", { name: "Report" })).toBeInTheDocument();
    expect(
      screen
        .getAllByRole("radio")
        .map((r) => document.getElementById(`${r.id}-title`)?.textContent)
    ).toEqual([
      "Offensive or hateful",
      "Harassment",
      "Sexual",
      "Violent or dangerous",
      "Spam or misleading",
      "Something else",
    ]);
  });

  it("sends the reason and note, then thanks the reporter", async () => {
    open();
    await userEvent.click(
      screen.getByRole("radio", { name: "Spam or misleading" })
    );
    await userEvent.type(screen.getByRole("textbox"), "Not a real event");
    await send();
    expect(submit).toHaveBeenCalledWith({
      target,
      seenOn: undefined,
      reason: "SPAM",
      note: "Not a real event",
    });
    expect(
      await screen.findByText("Thanks. We'll review this.")
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });

  it("asks for a reason", async () => {
    open();
    await send();
    expect(await screen.findByText("Choose a reason")).toBeInTheDocument();
    expect(submit).not.toHaveBeenCalled();
  });

  it("asks what something else is", async () => {
    open();
    await userEvent.click(
      screen.getByRole("radio", { name: "Something else" })
    );
    await send();
    expect(await screen.findByText("Tell us what's wrong")).toBeInTheDocument();
    expect(submit).not.toHaveBeenCalled();
  });

  it("keeps what was typed when the server refuses", async () => {
    submit.mockResolvedValue({ error: "Not found." });
    open();
    await userEvent.click(screen.getByRole("radio", { name: "Sexual" }));
    await userEvent.type(screen.getByRole("textbox"), "Look");
    await send();
    expect(await screen.findByRole("alert")).toHaveTextContent("Not found.");
    expect(screen.getByRole("textbox")).toHaveValue("Look");
  });
});

it("ReportPersonButton reports the person, and where they were seen", async () => {
  const seenOn = { type: "EVENT", id: "e1" } as const;
  render(<ReportPersonButton userId="u2" name="Mina" seenOn={seenOn} />);
  await userEvent.click(screen.getByRole("button", { name: "Report Mina" }));
  await userEvent.click(
    await screen.findByRole("radio", { name: "Harassment" })
  );
  await send();
  await waitFor(() =>
    expect(submit).toHaveBeenCalledWith({
      target: { type: "USER", id: "u2" },
      seenOn,
      reason: "HARASSMENT",
      note: "",
    })
  );
});
