import { renderHook } from "@testing-library/react";
import { useParams, usePathname } from "next/navigation";
import { useBackTarget } from "../use-back-target";

jest.mock("next/navigation", () => ({
  usePathname: jest.fn(),
  useParams: jest.fn(),
}));

function at(pathname: string, params: Record<string, string> = {}) {
  jest.mocked(usePathname).mockReturnValue(pathname);
  jest.mocked(useParams).mockReturnValue(params);
  return renderHook(() => useBackTarget()).result.current;
}

describe("useBackTarget", () => {
  it.each([
    ["/events/e1", { id: "e1" }],
    ["/events/e1/edit", { id: "e1" }],
    ["/series/s1/helpers", { id: "s1" }],
    ["/churches/c1/organisers/new", { id: "c1" }],
    ["/organisers/o1", { id: "o1" }],
    ["/organisers/o1/edit", { id: "o1" }],
    ["/organisers/o1/helpers/r1", { id: "o1", requestId: "r1" }],
    ["/events/create", {}],
    ["/profile/edit", {}],
  ])("goes back through history from %s", (pathname, params) => {
    expect(at(pathname, params)).toEqual({ kind: "history" });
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
