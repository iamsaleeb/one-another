import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { choose, mockSelectSupport } from "@/test/radix";
import { DatedServiceForm } from "../dated-service-form";
import {
  createDatedServicesAction,
  saveDatedServiceAction,
} from "../../actions/services";

const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
jest.mock("../../actions/services", () => ({
  createDatedServicesAction: jest.fn(async () => ({})),
  saveDatedServiceAction: jest.fn(async () => ({})),
}));

const pick = (option: string) => choose("Service", option);
const dateInputs = () => screen.getAllByLabelText<HTMLInputElement>(/^Date/);
const dates = () => dateInputs().map((input) => input.value);
const type = (input: HTMLElement, value: string) =>
  fireEvent.change(input, { target: { value } });

const open = () =>
  render(<DatedServiceForm churchId="c1" today="2026-12-26" />);

beforeAll(mockSelectSupport);
beforeEach(() => jest.clearAllMocks());

describe("DatedServiceForm", () => {
  it("fills in the dates of the service picked", async () => {
    open();
    await pick("Kiahk Praises (7 & 4)");
    expect(dates()).toEqual(["2026-12-26", "2027-01-02"]);
    await pick("Nativity Liturgy");
    expect(dates()).toEqual(["2027-01-06"]);
    await pick("Vespers");
    expect(dates()).toEqual([""]);
  });

  it("leaves dates the admin changed", async () => {
    open();
    await pick("Nativity Liturgy");
    type(dateInputs()[0], "2027-01-05");
    await pick("Epiphany Liturgy");
    expect(dates()).toEqual(["2027-01-05"]);
  });

  it("saves one service on several dates", async () => {
    open();
    await pick("Kiahk Praises (7 & 4)");
    await userEvent.click(
      screen.getByRole("button", { name: "Add another date" })
    );
    type(dateInputs()[2], "2027-01-03");
    await userEvent.click(
      screen.getByRole("button", { name: "Remove date 1" })
    );
    type(screen.getByLabelText("Start"), "19:00");
    await userEvent.click(screen.getByRole("button", { name: "Add service" }));
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/churches/c1/services")
    );
    expect(createDatedServicesAction).toHaveBeenCalledWith(
      "c1",
      expect.objectContaining({
        name: "KIAHK_PRAISES",
        dates: ["2027-01-02", "2027-01-03"],
        startTime: "19:00",
      })
    );
  });

  it("points at a date left empty", async () => {
    open();
    type(screen.getByLabelText("Start"), "19:00");
    await userEvent.click(screen.getByRole("button", { name: "Add service" }));
    expect(await screen.findByText("Enter a date")).toBeVisible();
    expect(createDatedServicesAction).not.toHaveBeenCalled();
  });

  it("shows what the server says about its dates", async () => {
    (createDatedServicesAction as jest.Mock).mockResolvedValueOnce({
      fieldErrors: { dates: ["Pick a day that hasn't passed."] },
    });
    open();
    await pick("Nativity Liturgy");
    type(screen.getByLabelText("Start"), "19:00");
    await userEvent.click(screen.getByRole("button", { name: "Add service" }));
    expect(
      await screen.findByText("Pick a day that hasn't passed.")
    ).toBeVisible();
  });

  it("edits a saved service, which has one date", async () => {
    render(
      <DatedServiceForm
        churchId="c1"
        today="2026-12-26"
        service={{
          id: "d1",
          name: "NATIVITY",
          customName: "",
          language: "",
          note: "",
          startTime: "19:00",
          endTime: null,
          date: "2027-01-06",
        }}
      />
    );
    expect(dates()).toEqual(["2027-01-06"]);
    expect(
      screen.queryByRole("button", { name: "Add another date" })
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(saveDatedServiceAction).toHaveBeenCalledWith(
        "d1",
        expect.objectContaining({ dates: ["2027-01-06"] })
      )
    );
  });
});
