jest.mock("@/auth", () => ({ auth: jest.fn() }));

jest.mock("@/domains/events/actions/data", () => ({
  getMyEventsPaged: jest.fn(),
  getEventsNotByCreatorPaged: jest.fn(),
}));

jest.mock("@/domains/events/dal/manageable", () => ({
  getManageableEventsPaged: jest.fn(),
}));

import { auth } from "@/auth";
import {
  getMyEventsPaged,
  getEventsNotByCreatorPaged,
} from "@/domains/events/actions/data";
import { getManageableEventsPaged } from "@/domains/events/dal/manageable";
import {
  loadMoreMyEventsAction,
  loadMoreManageableEventsAction,
  loadMoreCommunityEventsAction,
} from "@/domains/events/actions/pagination";

const mockAuth = auth as jest.Mock;
const mockGetMyEventsPaged = getMyEventsPaged as jest.Mock;
const mockGetManageableEventsPaged = getManageableEventsPaged as jest.Mock;
const mockGetEventsNotByCreatorPaged = getEventsNotByCreatorPaged as jest.Mock;

const fakePage = { items: [], nextCursor: null };

beforeEach(() => {
  jest.clearAllMocks();
  mockGetMyEventsPaged.mockResolvedValue(fakePage);
  mockGetManageableEventsPaged.mockResolvedValue(fakePage);
  mockGetEventsNotByCreatorPaged.mockResolvedValue(fakePage);
});

describe("loadMoreMyEventsAction", () => {
  it("returns empty page when unauthenticated", async () => {
    mockAuth.mockResolvedValue(null);
    const result = await loadMoreMyEventsAction(null);
    expect(result).toEqual({ items: [], nextCursor: null });
    expect(mockGetMyEventsPaged).not.toHaveBeenCalled();
  });

  it("calls getMyEventsPaged with userId and cursor when authenticated", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    await loadMoreMyEventsAction("cursor-x");
    expect(mockGetMyEventsPaged).toHaveBeenCalledWith(
      "user-1",
      "cursor-x"
    );
  });
});

describe("loadMoreManageableEventsAction", () => {
  it("returns empty page when unauthenticated", async () => {
    mockAuth.mockResolvedValue(null);
    const result = await loadMoreManageableEventsAction(null);
    expect(result).toEqual({ items: [], nextCursor: null });
    expect(mockGetManageableEventsPaged).not.toHaveBeenCalled();
  });

  it("loads the next page of manageable Events for the session", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    mockGetManageableEventsPaged.mockResolvedValue(fakePage);
    await loadMoreManageableEventsAction("cursor-1");
    expect(mockGetManageableEventsPaged).toHaveBeenCalledWith("cursor-1");
  });
});

describe("loadMoreCommunityEventsAction", () => {
  it("returns empty page when unauthenticated", async () => {
    mockAuth.mockResolvedValue(null);
    const result = await loadMoreCommunityEventsAction(null);
    expect(result).toEqual({ items: [], nextCursor: null });
  });

  it("calls getEventsNotByCreatorPaged with userId and cursor", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    await loadMoreCommunityEventsAction("cursor-z");
    expect(mockGetEventsNotByCreatorPaged).toHaveBeenCalledWith(
      "user-1",
      "cursor-z"
    );
  });
});

