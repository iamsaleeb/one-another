jest.mock("@/auth", () => ({
  auth: jest.fn(async () => ({ user: { id: "u1" } })),
}));
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(async () => "u1"),
}));
jest.mock("next/cache", () => ({ updateTag: jest.fn() }));
jest.mock("@/lib/db", () => ({ prisma: {} }));
jest.mock("@/domains/events/lifecycle", () => ({}));
jest.mock("@/domains/series/lifecycle", () => ({}));
jest.mock("@/domains/organisers/lifecycle", () => ({}));
jest.mock("@/domains/services/lifecycle", () => ({}));
jest.mock("@/domains/events/actions/data", () => ({}));
jest.mock("@/domains/events/dal/manageable", () => ({}));

import { ZodError } from "zod";
import * as attendance from "@/domains/events/actions/attendance";
import * as crud from "@/domains/events/actions/crud";
import * as pagination from "@/domains/events/actions/pagination";
import * as save from "@/domains/events/actions/save";
import * as churches from "@/domains/churches/actions/churches";
import * as organisers from "@/domains/organisers/actions/organisers";
import * as services from "@/domains/services/actions/services";
import * as series from "@/domains/series/actions/series";

// These take their ids inside an object, which their own schema checks.
const TAKES_AN_OBJECT = ["createOrganiserAction", "createSeriesAction"];

const takesId = Object.entries({
  ...attendance,
  ...crud,
  ...pagination,
  ...save,
  ...churches,
  ...organisers,
  ...series,
  ...services,
}).filter(([name]) => !TAKES_AN_OBJECT.includes(name));

// A client can send anything in place of an id, and Prisma reads an object as
// a filter that can match many rows.
it.each(takesId)("%s refuses an id that isn't text", async (_name, action) => {
  const call = action as (id: unknown, data: unknown) => Promise<unknown>;
  await expect(call({ not: "" }, {})).rejects.toBeInstanceOf(ZodError);
});
