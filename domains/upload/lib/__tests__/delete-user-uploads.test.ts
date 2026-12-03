jest.mock("@vercel/blob", () => ({ list: jest.fn(), del: jest.fn() }));
jest.mock("@/lib/db", () => ({
  prisma: {
    event: { findMany: jest.fn() },
    series: { findMany: jest.fn() },
    church: { findMany: jest.fn() },
  },
}));

import { del, list } from "@vercel/blob";
import { prisma } from "@/lib/db";
import { deleteUserUploads } from "../delete-user-uploads";

const mockList = list as jest.Mock;
const mockDel = del as jest.Mock;
const url = (path: string) =>
  `https://x.public.blob.vercel-storage.com/${path}`;

beforeEach(() => {
  jest.clearAllMocks();
  (prisma.event.findMany as jest.Mock).mockResolvedValue([]);
  (prisma.series.findMany as jest.Mock).mockResolvedValue([]);
  (prisma.church.findMany as jest.Mock).mockResolvedValue([]);
});

it("deletes the user's blobs but keeps covers still in use", async () => {
  mockList.mockImplementation(async ({ prefix, cursor }) => {
    if (prefix === "profile/u1/")
      return { blobs: [{ url: url("profile/u1/a.jpg") }], hasMore: false };
    if (prefix === "cover/u1/" && !cursor)
      return {
        blobs: [{ url: url("cover/u1/used.jpg") }],
        hasMore: true,
        cursor: "c2",
      };
    if (prefix === "cover/u1/")
      return { blobs: [{ url: url("cover/u1/old.jpg") }], hasMore: false };
    return { blobs: [], hasMore: false };
  });
  (prisma.event.findMany as jest.Mock).mockResolvedValue([
    { photoUrl: url("cover/u1/used.jpg") },
  ]);

  await deleteUserUploads("u1");

  expect(mockDel).toHaveBeenCalledWith([
    url("profile/u1/a.jpg"),
    url("cover/u1/old.jpg"),
  ]);
});

it("does nothing when the user uploaded nothing", async () => {
  mockList.mockResolvedValue({ blobs: [], hasMore: false });
  await deleteUserUploads("u1");
  expect(mockDel).not.toHaveBeenCalled();
});
