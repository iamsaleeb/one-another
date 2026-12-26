import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ServiceDates } from "../service-dates";
import {
  cancelFeastDateAction,
  cancelWeeklyDateAction,
  restoreWeeklyDateAction,
} from "../../actions/services";

jest.mock("../../actions/services", () => ({
  cancelFeastDateAction: jest.fn(async () => ({})),
  restoreFeastDateAction: jest.fn(async () => ({})),
  cancelWeeklyDateAction: jest.fn(async () => ({})),
  restoreWeeklyDateAction: jest.fn(async () => ({
    error: "Service not found.",
  })),
}));

it("cancels a date, or puts it back, saying when it can't", async () => {
  render(
    <ServiceDates
      kind="weekly"
      serviceId="w1"
      dates={[
        { date: "2027-01-03", cancelled: false },
        { date: "2027-01-10", cancelled: true },
      ]}
    />
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Cancel Sun 3 Jan" })
  );
  expect(cancelWeeklyDateAction).toHaveBeenCalledWith("w1", "2027-01-03");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();

  await userEvent.click(
    screen.getByRole("button", { name: "Undo Sun 10 Jan" })
  );
  expect(restoreWeeklyDateAction).toHaveBeenCalledWith("w1", "2027-01-10");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Service not found."
  );
});

it("cancels a feast's date", async () => {
  render(
    <ServiceDates
      kind="feast"
      serviceId="f1"
      dates={[{ date: "2027-01-06", cancelled: false }]}
    />
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Cancel Wed 6 Jan" })
  );
  expect(cancelFeastDateAction).toHaveBeenCalledWith("f1", "2027-01-06");
});
