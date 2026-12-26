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
import type { DatedRow } from "../../schedule";

const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
jest.mock("../../actions/services", () => ({
  savePassionWeekAction: jest.fn(async () => ({})),
}));

const save = savePassionWeekAction as jest.Mock;
const FROM = "2027-04-24";
const saved = (id: string, row: Partial<DatedRow> = {}): DatedRow => ({
  id,
  name: "GOOD_FRIDAY_PRAYERS",
  customName: "",
  language: "",
  note: "",
  startTime: "08:00",
  endTime: null,
  date: "2027-04-30",
  ...row,
});

const open = (rows: DatedRow[] = []) =>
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
    const rows = passionWeekRows(FROM, []);
    expect(rows).toHaveLength(19);
    expect(rows.slice(0, 2)).toEqual([
      expect.objectContaining({
        name: "DIVINE_LITURGY",
        date: FROM,
        startTime: "",
      }),
      expect.objectContaining({ name: "PALM_VESPERS", date: FROM }),
    ]);
    expect(rows.filter((r) => r.date === "2027-05-02")).toEqual([]);
  });

  it("puts saved services in their place, and keeps any others", () => {
    const rows = passionWeekRows(FROM, [
      saved("b", { language: "ENGLISH", startTime: "09:00" }),
      saved("a", { language: "ARABIC" }),
      saved("c", { name: "ANNUNCIATION", date: "2027-04-26" }),
    ]);
    expect(
      rows
        .filter((r) => r.date === "2027-04-30")
        .map((r) => [r.name, r.language, r.startTime])
    ).toEqual([
      ["GOOD_FRIDAY_PRAYERS", "ARABIC", "08:00"],
      ["GOOD_FRIDAY_PRAYERS", "ENGLISH", "09:00"],
      ["APOCALYPSE_NIGHT", "", ""],
    ]);
    expect(rows.some((r) => r.name === "ANNUNCIATION")).toBe(true);
  });
});

describe("PassionWeekForm", () => {
  it("saves only the services given a time", async () => {
    open([saved("d1")]);
    setStart(services(/Palm Sunday/, /Evening Pascha/)[0], "18:00");
    await submit();
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/churches/c1/services")
    );
    expect(save).toHaveBeenCalledWith("c1", {
      from: FROM,
      loadedIds: ["d1"],
      services: [
        expect.objectContaining({
          name: "EVENING_PASCHA",
          date: "2027-04-25",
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
    expect(within(second).getByLabelText("Start")).toHaveValue("");
    setStart(second, "10:00");
    // Two of a service need telling apart, so these are there to fill in.
    await userEvent.click(within(second).getByRole("button", { name: "Kids" }));
    await submit();
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(
      save.mock.calls[0][1].services.map((s: DatedRow) => [
        s.name,
        s.language,
        s.note,
        s.date,
      ])
    ).toEqual([
      ["GOOD_FRIDAY_PRAYERS", "ARABIC", "", "2027-04-30"],
      ["GOOD_FRIDAY_PRAYERS", "", "Kids", "2027-04-30"],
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
    setStart(added, "17:00");
    await submit();
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(save.mock.calls[0][1].services).toEqual([
      expect.objectContaining({ name: "VESPERS", date: "2027-05-02" }),
    ]);
  });

  it("keeps what was typed when it can't be saved", async () => {
    save.mockResolvedValueOnce({
      error: "That Passion Week is over. Reload the page.",
    });
    open();
    const [pascha] = services(/Palm Sunday/, /Evening Pascha/);
    setStart(pascha, "18:00");
    await submit();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That Passion Week is over."
    );
    expect(within(pascha).getByLabelText("Start")).toHaveValue("18:00");
    expect(push).not.toHaveBeenCalled();
  });
});
