import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { WeeklyDates } from "../weekly-dates";
import {
  cancelWeeklyDateAction,
  restoreWeeklyDateAction,
} from "../../actions/services";

jest.mock("../../actions/services", () => ({
  cancelWeeklyDateAction: jest.fn(async () => ({})),
  restoreWeeklyDateAction: jest.fn(async () => ({
    error: "Service not found.",
  })),
}));

it("cancels a date, or puts it back, saying when it can't", async () => {
  render(
    <WeeklyDates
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
