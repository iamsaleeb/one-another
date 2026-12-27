import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { choose, mockSelectSupport } from "@/test/radix";
import { PassionWeekForm, passionWeekRows } from "../passion-week-form";
import { savePassionWeekAction } from "../../actions/services";
import type { PassionWeekRow } from "../../schedule";

const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
jest.mock("../../actions/services", () => ({
  savePassionWeekAction: jest.fn(async () => ({})),
}));

const save = savePassionWeekAction as jest.Mock;
const FROM = "2027-04-24";
const saved = (
  id: string,
  row: Partial<PassionWeekRow> = {}
): PassionWeekRow => ({
  id,
  name: "GOOD_FRIDAY_PRAYERS",
  customName: "",
  language: "",
  note: "",
  startTime: "08:00",
  endTime: null,
  day: "GOOD_FRIDAY",
  ...row,
});

const open = (rows: PassionWeekRow[] = []) =>
  render(<PassionWeekForm churchId="c1" from={FROM} saved={rows} />);
const day = (name: RegExp) => within(screen.getByRole("region", { name }));
const services = (name: RegExp, service: RegExp) =>
  day(name).queryAllByRole("group", { name: service });
const setStart = (group: HTMLElement, value: string) =>
  fireEvent.change(within(group).getByLabelText("Start"), {
    target: { value },
  });
const submit = () =>
  userEvent.click(screen.getByRole("button", { name: "Save" }));

beforeAll(mockSelectSupport);
beforeEach(() => jest.clearAllMocks());

describe("passionWeekRows", () => {
  it("lists the usual services, blank", () => {
    const rows = passionWeekRows([]);
    expect(rows).toHaveLength(19);
    expect(rows.slice(0, 2)).toEqual([
      expect.objectContaining({
        name: "DIVINE_LITURGY",
        day: "LAZARUS_SATURDAY",
        startTime: "",
      }),
      expect.objectContaining({
        name: "PALM_VESPERS",
        day: "LAZARUS_SATURDAY",
      }),
    ]);
    expect(rows.filter((r) => r.day === "EASTER_SUNDAY")).toEqual([]);
  });

  it("puts saved services in their place, and keeps any others", () => {
    const rows = passionWeekRows([
      saved("b", { language: "ENGLISH", startTime: "09:00" }),
      saved("a", { language: "ARABIC" }),
      saved("c", { name: "VESPERS", day: "MONDAY" }),
    ]);
    expect(
      rows
        .filter((r) => r.day === "GOOD_FRIDAY")
        .map((r) => [r.name, r.language, r.startTime])
    ).toEqual([
      ["GOOD_FRIDAY_PRAYERS", "ARABIC", "08:00"],
      ["GOOD_FRIDAY_PRAYERS", "ENGLISH", "09:00"],
      ["APOCALYPSE_NIGHT", "", ""],
    ]);
    expect(rows.some((r) => r.name === "VESPERS")).toBe(true);
  });
});

describe("PassionWeekForm", () => {
  it("saves only the services given a time", async () => {
    open([saved("d1")]);
    setStart(services(/Palm Sunday/, /Evening Pascha/)[0]!, "18:00");
    await submit();
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/churches/c1/services")
    );
    expect(save).toHaveBeenCalledWith("c1", {
      loadedIds: ["d1"],
      services: [
        expect.objectContaining({
          name: "EVENING_PASCHA",
          day: "PALM_SUNDAY",
          startTime: "18:00",
          endTime: null,
        }),
        expect.objectContaining({ name: "GOOD_FRIDAY_PRAYERS" }),
      ],
    });
  });

  it("adds another of a service, for another language or for Kids", async () => {
    open([saved("d1", { language: "ARABIC" })]);
    expect(services(/Good Friday/, /Good Friday Prayers/)).toHaveLength(1);
    await userEvent.click(
      day(/Good Friday/).getByRole("button", {
        name: "Add another Good Friday Prayers",
      })
    );
    const [, second] = services(/Good Friday/, /Good Friday Prayers/);
    expect(within(second!).getByLabelText("Start")).toHaveValue("");
    setStart(second!, "10:00");
    // Two of a service need telling apart, so these are there to fill in.
    await userEvent.click(
      within(second!).getByRole("button", { name: "Kids" })
    );
    await submit();
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(
      save.mock.calls[0][1].services.map((s: PassionWeekRow) => [
        s.name,
        s.language,
        s.note,
        s.day,
      ])
    ).toEqual([
      ["GOOD_FRIDAY_PRAYERS", "ARABIC", "", "GOOD_FRIDAY"],
      ["GOOD_FRIDAY_PRAYERS", "", "Kids", "GOOD_FRIDAY"],
    ]);
  });

  it("removes a service", async () => {
    open([saved("d1")]);
    await userEvent.click(
      day(/Good Friday/).getByRole("button", {
        name: "Remove Good Friday Prayers",
      })
    );
    await submit();
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith(
        "c1",
        expect.objectContaining({ loadedIds: ["d1"], services: [] })
      )
    );
  });

  it("adds a service the day's list lacks", async () => {
    open();
    await userEvent.click(
      day(/Easter Sunday/).getByRole("button", { name: "Add a service" })
    );
    const [added] = services(/Easter Sunday/, /./);
    await choose("Service", "Vespers");
    setStart(added!, "17:00");
    await submit();
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(save.mock.calls[0][1].services).toEqual([
      expect.objectContaining({ name: "VESPERS", day: "EASTER_SUNDAY" }),
    ]);
  });

  it("keeps what was typed when it can't be saved", async () => {
    save.mockResolvedValueOnce({
      error: "That service is already listed.",
    });
    open();
    const [pascha] = services(/Palm Sunday/, /Evening Pascha/);
    setStart(pascha!, "18:00");
    await submit();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That service is already listed."
    );
    expect(within(pascha!).getByLabelText("Start")).toHaveValue("18:00");
    expect(push).not.toHaveBeenCalled();
  });
});
