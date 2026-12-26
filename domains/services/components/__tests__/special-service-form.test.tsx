import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { choose, mockSelectSupport } from "@/test/radix";
import { SpecialServiceForm } from "../special-service-form";
import {
  createDatedServiceAction,
  createFeastServiceAction,
  saveDatedServiceAction,
  saveFeastServiceAction,
} from "../../actions/services";

const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
jest.mock("../../actions/services", () => ({
  createDatedServiceAction: jest.fn(async () => ({})),
  createFeastServiceAction: jest.fn(async () => ({})),
  saveDatedServiceAction: jest.fn(async () => ({})),
  saveFeastServiceAction: jest.fn(async () => ({})),
}));

const pick = (option: string) => choose("Service", option);
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));
const back = () =>
  waitFor(() => expect(push).toHaveBeenCalledWith("/churches/c1/services"));

const row = {
  language: "",
  note: "",
  startTime: "19:00",
  endTime: null,
};
const open = (
  service?: React.ComponentProps<typeof SpecialServiceForm>["service"]
) =>
  render(
    <SpecialServiceForm churchId="c1" today="2026-12-26" service={service} />
  );
const options = async () => {
  await userEvent.click(screen.getByRole("combobox", { name: "Service" }));
  return (await screen.findAllByRole("option")).map((o) => o.textContent);
};

beforeAll(mockSelectSupport);
beforeEach(() => jest.clearAllMocks());

describe("SpecialServiceForm", () => {
  it("asks no date for a feast, and says when it is next", async () => {
    open();
    expect(screen.getByLabelText("Date")).toBeInTheDocument();
    await pick("Kiahk Praises (7 & 4)");
    expect(screen.queryByLabelText("Date")).not.toBeInTheDocument();
    expect(
      screen.getByText("Held every year. Next on Sat 26 Dec, Sat 2 Jan.")
    ).toBeVisible();

    type("Start", "19:00");
    await press("Add service");
    await back();
    expect(createFeastServiceAction).toHaveBeenCalledWith(
      "c1",
      expect.objectContaining({ name: "KIAHK_PRAISES", startTime: "19:00" })
    );
    expect(createDatedServiceAction).not.toHaveBeenCalled();
  });

  it("asks the date of anything else, held once", async () => {
    open();
    type("Start", "19:00");
    await press("Add service");
    expect(await screen.findByText("Enter a date")).toBeVisible();
    expect(createDatedServiceAction).not.toHaveBeenCalled();

    type("Date", "2027-02-01");
    await press("Add service");
    await back();
    expect(createDatedServiceAction).toHaveBeenCalledWith(
      "c1",
      expect.objectContaining({ name: "DIVINE_LITURGY", date: "2027-02-01" })
    );
  });

  it("shows what the server says about the date", async () => {
    (createDatedServiceAction as jest.Mock).mockResolvedValueOnce({
      fieldErrors: { date: ["Pick a day that hasn't passed."] },
    });
    open();
    type("Date", "2026-12-26");
    type("Start", "19:00");
    await press("Add service");
    expect(
      await screen.findByText("Pick a day that hasn't passed.")
    ).toBeVisible();
  });

  it("edits a feast, which stays one", async () => {
    open({ ...row, id: "f1", name: "NATIVITY", cancellations: [] });
    type("Start", "20:00");
    await press("Save changes");
    await back();
    expect(saveFeastServiceAction).toHaveBeenCalledWith(
      "f1",
      expect.objectContaining({ name: "NATIVITY", startTime: "20:00" })
    );
    expect(await options()).not.toContain("Divine Liturgy");
  });

  it("edits a service on a date, which stays one", async () => {
    open({
      ...row,
      id: "d1",
      name: "OTHER",
      customName: "Bishop's visit",
      date: "2027-02-01",
    });
    type("Date", "2027-02-08");
    await press("Save changes");
    await back();
    expect(saveDatedServiceAction).toHaveBeenCalledWith(
      "d1",
      expect.objectContaining({
        customName: "Bishop's visit",
        date: "2027-02-08",
      })
    );
    expect(await options()).not.toContain("Nativity Liturgy");
  });
});
