import { isInManage, isManageScreen } from "@/lib/manage-routes";

describe("isManageScreen", () => {
  it.each(["/manage/events", "/manage/churches", "/manage/organisers"])(
    "is true under the hub: %s",
    (pathname) => expect(isManageScreen(pathname)).toBe(true)
  );

  it.each(["/manage", "/manager", "/", "/events/e1"])(
    "is false for %s",
    (pathname) => expect(isManageScreen(pathname)).toBe(false)
  );
});

describe("isInManage", () => {
  it.each(["/manage", "/manage/events"])("is true for %s", (pathname) =>
    expect(isInManage(pathname)).toBe(true)
  );

  it.each(["/manager", "/my-events"])("is false for %s", (pathname) =>
    expect(isInManage(pathname)).toBe(false)
  );
});
