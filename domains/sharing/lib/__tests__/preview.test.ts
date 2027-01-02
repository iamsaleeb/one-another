import {
  churchPreview,
  eventPreview,
  organiserPreview,
  previewMetadata,
  seriesPreview,
  TAGLINE,
} from "../preview";

const event = {
  id: "e1",
  title: "Youth Camp 2027",
  // 6 pm on Friday and 2 pm on Sunday, in Sydney.
  datetime: new Date("2027-01-15T07:00:00Z"),
  endDatetime: new Date("2027-01-17T03:00:00Z"),
  timezone: "Australia/Sydney",
  location: "Mt Eliza",
  cancelledAt: null,
  church: { name: "St Mark's" },
  organiser: { name: "Youth" },
};
const WHEN = "Fri 15 Jan, 6:00 pm – Sun 17 Jan, 2:00 pm";
const HOST = "Hosted by Youth · St Mark's";
const described = (change: Partial<typeof event> | object) =>
  eventPreview({ ...event, ...change }).description;

describe("eventPreview", () => {
  it("says what, when, where and who", () => {
    expect(eventPreview(event)).toEqual({
      title: "Youth Camp 2027",
      description: `${WHEN} · Mt Eliza\n${HOST}`,
      path: "/events/e1",
    });
  });

  it("leaves out what the Event doesn't have", () => {
    const noTime = { datetime: null, endDatetime: null };
    expect(described({ location: null })).toBe(`${WHEN}\n${HOST}`);
    expect(described(noTime)).toBe(`Mt Eliza\n${HOST}`);
    expect(described({ ...noTime, location: null })).toBe(HOST);
    expect(described({ organiser: null })).toBe(
      `${WHEN} · Mt Eliza\nHosted by St Mark's`
    );
  });

  it("gives times in the Event's own timezone", () => {
    expect(described({ timezone: "Australia/Perth" })).toContain(
      "Fri 15 Jan, 3:00 pm – Sun 17 Jan, 11:00 am"
    );
  });

  it.each([null, "Nowhere/Else"])("takes timezone %p as Sydney", (timezone) => {
    expect(described({ timezone })).toContain(WHEN);
  });

  it("says first that it is cancelled", () => {
    expect(eventPreview({ ...event, cancelledAt: new Date() }).title).toBe(
      "Cancelled: Youth Camp 2027"
    );
  });
});

describe("seriesPreview", () => {
  const series = {
    id: "s1",
    name: "Tuesday Bible Study",
    cadence: "WEEKLY",
    cancelledAt: null,
    church: { name: "St Mark's" },
    organiser: null,
  };

  it("says how often it meets and who hosts it", () => {
    expect(seriesPreview(series)).toEqual({
      title: "Tuesday Bible Study",
      description: "Weekly\nHosted by St Mark's",
      path: "/series/s1",
    });
  });

  it("leaves out a cadence that says nothing", () => {
    expect(seriesPreview({ ...series, cadence: "CUSTOM" }).description).toBe(
      "Hosted by St Mark's"
    );
  });

  it("says first that it is cancelled", () => {
    expect(seriesPreview({ ...series, cancelledAt: new Date() }).title).toBe(
      "Cancelled: Tuesday Bible Study"
    );
  });
});

describe("churchPreview", () => {
  const church = { id: "c1", name: "St Mark's" };

  it("says where it is", () => {
    const address = { suburb: "Guildford", city: "Sydney" };
    expect(churchPreview({ ...church, address })).toEqual({
      title: "St Mark's",
      description: "Guildford, Sydney",
      path: "/churches/c1",
    });
  });

  it("falls back to the app's tagline", () => {
    expect(churchPreview({ ...church, address: null }).description).toBe(
      TAGLINE
    );
  });
});

it("organiserPreview names its Church", () => {
  expect(
    organiserPreview({ id: "o1", name: "Youth", church: { name: "St Mark's" } })
  ).toEqual({
    title: "Youth",
    description: "St Mark's",
    path: "/organisers/o1",
  });
});

// Next.js would give an opengraph-image file the deployment's own address on
// staging, which is behind a login. One named here gets the site's.
it("previewMetadata names the page's own image", () => {
  const preview = { title: "Youth", description: "St Mark's", path: "/x/1" };
  expect(previewMetadata(preview)).toEqual({
    openGraph: {
      title: "Youth",
      description: "St Mark's",
      url: "/x/1",
      siteName: "1Another",
      locale: "en_AU",
      type: "website",
      images: [
        { url: "/x/1/preview.jpg", width: 1200, height: 630, alt: "Youth" },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: "Youth",
      description: "St Mark's",
    },
    alternates: { canonical: "/x/1" },
  });
});
