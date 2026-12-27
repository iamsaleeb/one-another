import { Activity } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { choose, mockSelectSupport } from "@/test/radix";
import type { PassionWeekRow } from "../../schedule";
import { SpecialServiceForm } from "../special-service-form";
import { PassionWeekForm } from "../passion-week-form";
import { WeeklyServiceForm } from "../weekly-service-form";
import {
  savePassionWeekAction,
  saveWeeklyServiceAction,
} from "../../actions/services";

// Next keeps the last screens mounted but hidden, so a form that was left is
// the same one when it is opened again.

const push = jest.fn();
const refresh = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));
jest.mock("../../actions/services", () => ({
  createWeeklyServiceAction: jest.fn(async () => ({})),
  saveWeeklyServiceAction: jest.fn(async () => ({})),
  createFeastServiceAction: jest.fn(async () => ({})),
  savePassionWeekAction: jest.fn(async () => ({})),
}));

const FROM = "2027-04-24";
const pascha = (id: string, startTime: string): PassionWeekRow => ({
  id,
  name: "EVENING_PASCHA",
  customName: "",
  language: "",
  note: "",
  startTime,
  endTime: null,
  day: "PALM_SUNDAY",
});
const start = () => screen.getAllByLabelText<HTMLInputElement>("Start");
const type = (input: HTMLElement, value: string) =>
  fireEvent.change(input, { target: { value } });
const press = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));

beforeAll(mockSelectSupport);
beforeEach(() => jest.clearAllMocks());

// Leaves the screen, then opens it again showing `next`.
function reopen(
  rerender: (ui: React.ReactElement) => void,
  shown: React.ReactElement,
  next = shown
) {
  rerender(<Activity mode="hidden">{shown}</Activity>);
  rerender(<Activity mode="visible">{next}</Activity>);
}

it("opens Passion Week with what was saved", async () => {
  const week = (saved: PassionWeekRow[]) => (
    <PassionWeekForm churchId="c1" from={FROM} saved={saved} />
  );
  const { rerender } = render(
    <Activity mode="visible">{week([pascha("old", "18:00")])}</Activity>
  );
  await press("Save");
  await waitFor(() => expect(push).toHaveBeenCalled());

  const saved = week([pascha("new", "18:00")]);
  reopen(rerender, saved);
  await press("Save");
  await waitFor(() => expect(savePassionWeekAction).toHaveBeenCalledTimes(2));
  expect(
    (savePassionWeekAction as jest.Mock).mock.calls[1][1].loadedIds
  ).toEqual(["new"]);
});

it("opens blank for the next special service", async () => {
  const form = <SpecialServiceForm churchId="c1" today="2026-12-26" />;
  const { rerender } = render(<Activity mode="visible">{form}</Activity>);
  await choose("Service", "Kiahk Praises (7 & 4)");
  type(start()[0]!, "19:00");
  await press("Add service");
  await waitFor(() => expect(push).toHaveBeenCalled());

  reopen(rerender, form);
  expect(start()[0]).toHaveValue("");
  expect(screen.getByLabelText("Date")).toHaveValue("");
});

it("opens blank for the next weekly service", async () => {
  const form = <WeeklyServiceForm churchId="c1" />;
  const { rerender } = render(<Activity mode="visible">{form}</Activity>);
  type(start()[0]!, "08:00");
  await press("Add service");
  await waitFor(() => expect(push).toHaveBeenCalled());
  reopen(rerender, form);
  expect(start()[0]).toHaveValue("");
});

it("keeps what was typed but not saved", () => {
  const form = <WeeklyServiceForm churchId="c1" />;
  const { rerender } = render(<Activity mode="visible">{form}</Activity>);
  type(start()[0]!, "08:00");
  reopen(rerender, form);
  expect(start()[0]).toHaveValue("08:00");
});

it("keeps what was typed when one of its dates is cancelled", () => {
  const form = (cancellations: Array<{ date: string }>) => (
    <WeeklyServiceForm
      churchId="c1"
      service={{
        ...pascha("w1", "18:00"),
        name: "VESPERS",
        day: "SUNDAY",
        cancellations,
      }}
    />
  );
  const { rerender } = render(form([]));
  type(start()[0]!, "17:00");
  rerender(form([{ date: "2027-01-03" }]));
  expect(start()[0]).toHaveValue("17:00");
});

it("labels each form's own fields while another is hidden", () => {
  render(
    <>
      <WeeklyServiceForm churchId="c1" />
      <SpecialServiceForm churchId="c1" today="2026-12-26" />
    </>
  );
  expect(new Set(start()).size).toBe(2);
});

it("takes the admin to what went wrong", async () => {
  (saveWeeklyServiceAction as jest.Mock).mockResolvedValue({
    error: "That service is already listed.",
  });
  render(
    <WeeklyServiceForm
      churchId="c1"
      service={{
        ...pascha("w1", "18:00"),
        name: "VESPERS",
        day: "SUNDAY",
        cancellations: [],
      }}
    />
  );
  await press("Save changes");
  await waitFor(() => expect(screen.getByRole("alert")).toHaveFocus());
  expect(screen.queryByRole("button", { name: "Reload" })).toBeNull();
});

it("offers to reload a Passion Week someone else changed", async () => {
  (savePassionWeekAction as jest.Mock).mockResolvedValueOnce({
    error: "Someone else has changed this Passion Week.",
    stale: true,
  });
  render(<PassionWeekForm churchId="c1" from={FROM} saved={[]} />);
  await press("Save");
  await userEvent.click(await screen.findByRole("button", { name: "Reload" }));
  expect(refresh).toHaveBeenCalled();
});
