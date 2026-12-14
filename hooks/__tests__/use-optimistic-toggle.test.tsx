import { act, renderHook } from "@testing-library/react";
import {
  pendingDelta,
  useOptimisticToggle,
} from "@/hooks/use-optimistic-toggle";

const mockToastError = jest.fn();
jest.mock("sonner", () => ({
  toast: { error: (...args: unknown[]) => mockToastError(...args) },
}));

beforeEach(() => jest.clearAllMocks());

describe("pendingDelta", () => {
  it("is 0 when the screen matches the server", () => {
    expect(pendingDelta(true, true)).toBe(0);
    expect(pendingDelta(false, false)).toBe(0);
  });

  it("is +1 while turning on and -1 while turning off", () => {
    expect(pendingDelta(false, true)).toBe(1);
    expect(pendingDelta(true, false)).toBe(-1);
  });
});

describe("useOptimisticToggle", () => {
  it("shows the new value while the server works, then the server's", async () => {
    let finish: (v: object) => void = () => {};
    const on = jest.fn(
      () =>
        new Promise<object>((r) => {
          finish = r;
        })
    );
    const off = jest.fn();
    const { result } = renderHook(() =>
      useOptimisticToggle(false, { on, off })
    );

    act(() => result.current.toggle());
    expect(result.current.shown).toBe(true);
    expect(result.current.isPending).toBe(true);
    expect(on).toHaveBeenCalled();
    expect(off).not.toHaveBeenCalled();

    // The server's value (still false here) takes over when it answers.
    await act(async () => finish({}));
    expect(result.current.shown).toBe(false);
    expect(mockToastError).not.toHaveBeenCalled();
  });

  it("calls off when on, and toasts a refusal", async () => {
    const on = jest.fn();
    const off = jest.fn().mockResolvedValue({ error: "Nope." });
    const { result } = renderHook(() => useOptimisticToggle(true, { on, off }));

    await act(async () => result.current.toggle());
    expect(off).toHaveBeenCalled();
    expect(mockToastError).toHaveBeenCalledWith("Nope.");
    expect(result.current.shown).toBe(true);
  });
});
