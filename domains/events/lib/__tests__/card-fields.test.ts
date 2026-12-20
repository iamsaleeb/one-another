import { cardFields } from "../card-fields";

describe("cardFields", () => {
  it("keeps what the card shows and drops the rest of the row", () => {
    const shown = {
      id: "e1",
      datetime: new Date("2026-12-20T08:00:00Z"),
      endDatetime: new Date("2026-12-20T10:00:00Z"),
      title: "Youth Night",
      churchName: "Grace Church",
      organiser: { name: "Youth" },
      category: "YOUTH_MEETING",
      cancelledAt: null,
      isDraft: false,
      photoUrl: "https://utfs.io/f/photo.jpg",
      isRegistered: true,
    };
    const row = { ...shown, description: "Long text", categoryDetails: {} };
    expect(cardFields(row)).toEqual(shown);
  });
});
