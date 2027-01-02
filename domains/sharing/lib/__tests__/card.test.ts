import { churchCard, eventCard, organiserCard, seriesCard } from "../card";

const host = { church: { name: "St Mark's" }, organiser: { name: "Youth" } };
const event = {
  ...host,
  title: "Youth Camp",
  category: "CAMP",
  photoUrl: "photo",
  isDraft: false,
  cancelledAt: null,
  removedAt: null,
  series: null,
};
const series = {
  ...host,
  name: "Tuesday Bible Study",
  category: "BIBLE_STUDY",
  photoUrl: null,
  cancelledAt: null,
  removedAt: null,
};
const THEN = new Date("2027-01-01T00:00:00Z");

describe("eventCard", () => {
  it("shows the Event, its host and its Category's tone", () => {
    expect(eventCard(event)).toEqual({
      title: "Youth Camp",
      subtitle: "Youth · St Mark's",
      photoUrl: "photo",
      tone: expect.any(String),
      cancelled: false,
    });
  });

  it("labels a cancelled one, under its plain title", () => {
    expect(eventCard({ ...event, cancelledAt: THEN })).toMatchObject({
      title: "Youth Camp",
      cancelled: true,
    });
  });

  it.each([
    ["a draft", { isDraft: true }],
    ["a removed one", { removedAt: THEN }],
    ["one in a removed Series", { series: { removedAt: THEN } }],
  ])("shows nothing of %s", (_, change) => {
    expect(eventCard({ ...event, ...change })).toBeNull();
  });

  it("has nothing for a missing one", () => {
    expect(eventCard(null)).toBeNull();
  });
});

describe("seriesCard", () => {
  it("shows the Series and its host", () => {
    expect(seriesCard(series)).toMatchObject({
      title: "Tuesday Bible Study",
      subtitle: "Youth · St Mark's",
      cancelled: false,
    });
    expect(seriesCard({ ...series, cancelledAt: THEN })?.cancelled).toBe(true);
  });

  it("shows nothing of a removed or missing one", () => {
    expect(seriesCard({ ...series, removedAt: THEN })).toBeNull();
    expect(seriesCard(null)).toBeNull();
  });
});

it("churchCard shows where the Church is, in the brand's colours", () => {
  const church = { name: "St Mark's", photoUrl: null };
  const address = { suburb: "Guildford", city: "Sydney" };
  expect(churchCard({ ...church, address })).toEqual({
    title: "St Mark's",
    subtitle: "Guildford, Sydney",
    photoUrl: null,
    tone: null,
    cancelled: false,
  });
  expect(churchCard({ ...church, address: null })?.subtitle).toBeNull();
  expect(churchCard(null)).toBeNull();
});

it("organiserCard shows its Church", () => {
  expect(
    organiserCard({
      name: "Youth",
      photoUrl: null,
      church: { name: "St Mark's" },
    })
  ).toMatchObject({ title: "Youth", subtitle: "St Mark's", tone: null });
  expect(organiserCard(null)).toBeNull();
});
