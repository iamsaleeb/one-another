import { renderHook } from "@testing-library/react";
import { usePathname } from "next/navigation";
import { useBackTarget } from "../use-back-target";

jest.mock("next/navigation", () => ({
  usePathname: jest.fn(),
}));

function at(pathname: string) {
  jest.mocked(usePathname).mockReturnValue(pathname);
  return renderHook(() => useBackTarget()).result.current;
}

describe("useBackTarget", () => {
  it.each([
    ["/events/e1"],
    ["/events/e1/edit"],
    ["/series/s1/helpers"],
    ["/churches/c1/organisers/new"],
    ["/organisers/o1"],
    ["/organisers/o1/edit"],
    ["/organisers/o1/helpers/r1"],
    ["/events/create"],
    ["/profile/edit"],
  ])("goes back through history from %s", (pathname) => {
    expect(at(pathname)).toEqual({ kind: "history" });
  });

  it.each([["/manage/events"], ["/manage/churches"], ["/manage/organisers"]])(
    "leads %s back to the Manage hub",
    (pathname) => {
      expect(at(pathname)).toEqual({ kind: "link", href: "/manage" });
    }
  );

  it.each([["/"], ["/churches"], ["/series"], ["/manage"]])(
    "shows the home header on %s",
    (pathname) => {
      expect(at(pathname)).toBeNull();
    }
  );
});
