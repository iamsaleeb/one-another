jest.mock("@/domains/events/lifecycle", () => ({
  saveEventForUser: jest.fn(),
  unsaveEventForUser: jest.fn(),
}));

import {
  saveEventAction,
  unsaveEventAction,
} from "@/domains/events/actions/save";
import {
  saveEventForUser,
  unsaveEventForUser,
} from "@/domains/events/lifecycle";

const mockSave = saveEventForUser as jest.Mock;
const mockUnsave = unsaveEventForUser as jest.Mock;

beforeEach(() => jest.clearAllMocks());

describe("saveEventAction", () => {
  it("saves through the Event lifecycle", async () => {
    mockSave.mockResolvedValue({});
    expect(await saveEventAction("event-1")).toEqual({});
    expect(mockSave).toHaveBeenCalledWith("event-1");
  });

  it("passes on the lifecycle's refusal", async () => {
    mockSave.mockResolvedValue({ error: "Event not found." });
    expect(await saveEventAction("event-1")).toEqual({
      error: "Event not found.",
    });
  });
});

describe("unsaveEventAction", () => {
  it("unsaves through the Event lifecycle", async () => {
    mockUnsave.mockResolvedValue({});
    expect(await unsaveEventAction("event-1")).toEqual({});
    expect(mockUnsave).toHaveBeenCalledWith("event-1");
  });

  it("passes on the lifecycle's refusal", async () => {
    mockUnsave.mockResolvedValue({ error: "You must be signed in." });
    expect(await unsaveEventAction("event-1")).toEqual({
      error: "You must be signed in.",
    });
  });
});
