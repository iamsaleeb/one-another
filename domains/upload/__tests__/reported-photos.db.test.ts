jest.mock("@vercel/blob", () => ({ del: jest.fn(), list: jest.fn() }));
jest.mock("next/cache", () => ({
  updateTag: jest.fn(),
  revalidateTag: jest.fn(),
  revalidatePath: jest.fn(),
}));
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

import { del, list } from "@vercel/blob";
import { prisma } from "@/lib/db";
import { submitReport } from "@/domains/moderation/reports";
import { signInAs } from "@/domains/roles/testing";
import {
  as,
  makeChurch,
  makeEvent,
  makeOrganiser,
  makeUser,
} from "@/test/db/factories";
import { deleteUploadedFileAction } from "../actions/upload";
import { deleteUserUploads } from "../lib/delete-user-uploads";

// A Report's photo is its evidence, so whoever uploaded it can't delete it.

const HOST = "https://abc-123.public.blob.vercel-storage.com";
const REPORTED = `${HOST}/cover/author/party-AbC123.jpg`;
const OTHER = `${HOST}/cover/author/other-AbC123.jpg`;

const report = () =>
  submitReport(
    { target: { type: "EVENT", id: "e1" }, reason: "OFFENSIVE" },
    as("reader")
  );

beforeEach(async () => {
  jest.clearAllMocks();
  for (const id of ["author", "reader"]) await makeUser(id);
  await makeChurch("c1");
  await makeEvent({ id: "e1", churchId: "c1", photoUrl: REPORTED });
  signInAs("author");
});

describe("deleting an upload", () => {
  it("keeps a photo that a Report holds, however its address is written", async () => {
    expect(await report()).toEqual({});
    // Taken off the Event first, as the form does.
    await prisma.event.update({
      where: { id: "e1" },
      data: { photoUrl: null },
    });

    for (const url of [
      REPORTED,
      `${REPORTED}?download=1`,
      `${REPORTED}#x`,
      REPORTED.replace("party", "%70arty"),
      REPORTED.replace("/cover/", "/%63over/"),
    ])
      await deleteUploadedFileAction(url);

    expect(del).not.toHaveBeenCalled();
  });

  it("keeps one the Event had under another spelling of its address", async () => {
    await prisma.event.update({
      where: { id: "e1" },
      data: { photoUrl: `${REPORTED.replace("party", "%70arty")}?x=1` },
    });
    await report();

    await deleteUploadedFileAction(REPORTED);

    expect(del).not.toHaveBeenCalled();
  });

  it("keeps it once the Report is dealt with", async () => {
    await report();
    await prisma.report.updateMany({ data: { status: "DISMISSED" } });

    await deleteUploadedFileAction(REPORTED);

    expect(del).not.toHaveBeenCalled();
  });

  it("deletes one no Report holds", async () => {
    await report();

    await deleteUploadedFileAction(OTHER);

    expect(del).toHaveBeenCalledWith([OTHER]);
  });

  it("makes a Report wait for a deletion under way", async () => {
    let finishDeleting = () => {};
    let started = () => {};
    const deleting = new Promise<void>((resolve) => (started = resolve));
    jest.mocked(del).mockImplementation(() => {
      started();
      return new Promise((resolve) => (finishDeleting = resolve));
    });
    const deletion = deleteUploadedFileAction(REPORTED);
    await deleting;

    let reported = false;
    const reporting = report().then(() => (reported = true));
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(reported).toBe(false);

    finishDeleting();
    await Promise.all([deletion, reporting]);
    expect(await prisma.report.count()).toBe(1);
  });
});

describe("deleting an account's uploads", () => {
  beforeEach(() => {
    jest.mocked(del).mockResolvedValue(undefined);
    jest.mocked(list).mockImplementation((async ({
      prefix,
    }: {
      prefix: string;
    }) => ({
      blobs:
        prefix === "cover/author/" ? [{ url: REPORTED }, { url: OTHER }] : [],
      hasMore: false,
    })) as unknown as typeof list);
  });

  it("keeps a photo that a Report holds", async () => {
    await report();
    await prisma.event.delete({ where: { id: "e1" } });

    await deleteUserUploads("author");

    expect(del).toHaveBeenCalledWith([OTHER]);
  });

  it("keeps an Organiser's photo", async () => {
    await makeOrganiser("o1", "c1");
    await prisma.organiser.update({
      where: { id: "o1" },
      data: { photoUrl: OTHER },
    });

    await deleteUserUploads("author");

    // The Event still shows the first.
    expect(del).not.toHaveBeenCalled();
  });
});
