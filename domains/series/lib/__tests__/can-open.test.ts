import { buildAbility } from "@/domains/roles/lib/ability";
import { grants, type GrantsFixture } from "@/domains/roles/testing";
import { canOpenSeries } from "../can-open";

const series = {
  id: "s1",
  churchId: "c1",
  organiserId: null,
  removedAt: null as Date | null,
};
const removed = { ...series, removedAt: new Date("2026-01-01") };
const holding = (held: GrantsFixture) => buildAbility(grants(held));

describe("canOpenSeries", () => {
  it("lets anyone open a Series", () => {
    expect(canOpenSeries(buildAbility(null), series)).toBe(true);
  });

  it("lets those who edit a removed Series open it", () => {
    const editor = holding({
      series: [{ seriesId: "s1", role: "SERIES_EDITOR" }],
    });
    expect(canOpenSeries(editor, removed)).toBe(true);
  });

  it("keeps out a guest, a Helper, and an editor of one session", () => {
    const helper = holding({
      series: [{ seriesId: "s1", role: "SERIES_HELPER" }],
    });
    const sessionEditor = holding({
      event: [{ eventId: "e1", role: "EVENT_EDITOR" }],
    });
    for (const ability of [buildAbility(null), helper, sessionEditor])
      expect(canOpenSeries(ability, removed)).toBe(false);
  });
});
