jest.mock("next/cache", () => ({ updateTag: jest.fn() }));
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

import { updateTag } from "next/cache";
import { prisma } from "@/lib/db";
import { as, makeAddress, makeChurch, makeEvent } from "@/test/db/factories";
import { saveChurchAddress } from "../lifecycle";

const admin = () =>
  as("admin", { church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] });
const hour = 3_600_000;
const place = (id: string) =>
  prisma.event.findUniqueOrThrow({
    where: { id },
    select: { atChurch: true, addressId: true },
  });
const addressOfChurch = async (id: string) =>
  (await prisma.church.findUniqueOrThrow({ where: { id } })).addressId;

beforeEach(async () => {
  jest.clearAllMocks();
  await makeChurch("c1");
  await makeChurch("c2");
  await makeAddress("next");
});

it("takes upcoming Events with it and leaves past ones where they were", async () => {
  const span = (from: number, to: number) => ({
    churchId: "c1",
    datetime: new Date(Date.now() + from * hour),
    endDatetime: new Date(Date.now() + to * hour),
  });
  await makeEvent({ id: "over", ...span(-3, -1) });
  await makeEvent({ id: "live", ...span(-1, 1) });
  await makeEvent({ id: "coming", ...span(24, 25) });
  await makeEvent({ id: "draft", ...span(-3, -1), isDraft: true });
  await makeEvent({ id: "other", ...span(-3, -1), churchId: "c2" });

  expect(await saveChurchAddress("c1", "next", admin())).toEqual({});

  expect(await addressOfChurch("c1")).toBe("next");
  expect(await place("over")).toEqual({
    atChurch: false,
    addressId: "address-c1",
  });
  for (const id of ["live", "coming", "draft", "other"])
    expect(await place(id)).toEqual({ atChurch: true, addressId: null });
  expect((updateTag as jest.Mock).mock.calls.flat()).toEqual(
    expect.arrayContaining(["churches", "series", "church-address-c1"])
  );
});

it("changes nothing when the address is the one it has", async () => {
  await makeEvent({
    id: "over",
    churchId: "c1",
    datetime: new Date(0),
    endDatetime: new Date(hour),
  });
  expect(await saveChurchAddress("c1", "address-c1", admin())).toEqual({});
  expect(await place("over")).toEqual({ atChurch: true, addressId: null });
  expect(updateTag).not.toHaveBeenCalled();
});

it.each(["EVENT_MANAGER", "EVENT_CREATOR"] as const)(
  "refuses a Church %s",
  async (role) => {
    const who = as("staff", { church: [{ churchId: "c1", role }] });
    expect(await saveChurchAddress("c1", "next", who)).toEqual({
      error: "Unauthorised.",
    });
    expect(await addressOfChurch("c1")).toBe("address-c1");
  }
);

it("refuses another Church's admin, and an address that doesn't exist", async () => {
  expect(await saveChurchAddress("c2", "next", admin())).toEqual({
    error: "Unauthorised.",
  });
  expect(await saveChurchAddress("c1", "made-up", admin())).toMatchObject({
    fieldErrors: { address: [expect.any(String)] },
  });
  expect(await addressOfChurch("c1")).toBe("address-c1");
});
