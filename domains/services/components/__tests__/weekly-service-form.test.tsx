import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { choose, mockSelectSupport } from "@/test/radix";
import { WeeklyServiceForm } from "../weekly-service-form";
import {
  createWeeklyServiceAction,
  saveWeeklyServiceAction,
} from "../../actions/services";

const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
jest.mock("../../actions/services", () => ({
  createWeeklyServiceAction: jest.fn(async () => ({})),
  saveWeeklyServiceAction: jest.fn(async () => ({})),
}));

const create = createWeeklyServiceAction as jest.Mock;

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeAll(mockSelectSupport);
beforeEach(() => jest.clearAllMocks());

describe("WeeklyServiceForm", () => {
  it("offers the names used every week", async () => {
    render(<WeeklyServiceForm churchId="c1" />);
    await userEvent.click(screen.getByRole("combobox", { name: "Service" }));
    expect(
      (await screen.findAllByRole("option")).map((o) => o.textContent)
    ).toEqual([
      "Divine Liturgy",
      "Vespers",
      "Matins",
      "Midnight Praises (Tasbeha)",
      "Sunday School",
      "Other",
    ]);
  });

  it("saves what was typed, then goes back to the list", async () => {
    render(<WeeklyServiceForm churchId="c1" />);
    await choose("Service", "Other");
    type("Service name", "Hymns Class");
    await choose("Day", "Saturday");
    await choose("Language (optional)", "Arabic");
    await userEvent.click(screen.getByRole("button", { name: "Kids" }));
    type("Start", "17:00");
    await userEvent.click(screen.getByRole("button", { name: "Add service" }));

    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/churches/c1/services")
    );
    expect(create).toHaveBeenCalledWith("c1", {
      name: "OTHER",
      customName: "Hymns Class",
      day: "SATURDAY",
      language: "ARABIC",
      note: "Kids",
      startTime: "17:00",
      endTime: null,
    });
  });

  it("asks for a name only when it is Other", async () => {
    render(<WeeklyServiceForm churchId="c1" />);
    expect(screen.queryByLabelText("Service name")).not.toBeInTheDocument();
    await choose("Service", "Other");
    expect(screen.getByLabelText("Service name")).toBeInTheDocument();
  });

  it("stays, saying why, when it can't be saved", async () => {
    create.mockResolvedValueOnce({ error: "That service is already listed." });
    render(<WeeklyServiceForm churchId="c1" />);
    await userEvent.click(screen.getByRole("button", { name: "Add service" }));
    expect(await screen.findByText("Start time is required")).toBeVisible();
    expect(create).not.toHaveBeenCalled();

    type("Start", "08:00");
    await userEvent.click(screen.getByRole("button", { name: "Add service" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That service is already listed."
    );
    expect(push).not.toHaveBeenCalled();
  });

  it("edits a saved service", async () => {
    render(
      <WeeklyServiceForm
        churchId="c1"
        service={{
          id: "w1",
          name: "VESPERS",
          customName: "",
          language: "ENGLISH",
          note: "",
          startTime: "18:00",
          endTime: "19:00",
          day: "SATURDAY",
          cancellations: [],
        }}
      />
    );
    type("End (optional)", "19:30");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(saveWeeklyServiceAction).toHaveBeenCalledWith(
        "w1",
        expect.objectContaining({ name: "VESPERS", endTime: "19:30" })
      )
    );
  });
});
