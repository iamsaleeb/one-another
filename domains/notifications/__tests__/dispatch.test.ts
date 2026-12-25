jest.mock("next/server", () => ({ after: jest.fn() }));
jest.mock("@/lib/db", () => ({ prisma: {} }));
jest.mock("../transport", () => ({ getTransport: jest.fn() }));

import { after } from "next/server";
import { requestDispatch } from "../dispatch";

const afterMock = after as jest.MockedFunction<typeof after>;

// The db tests cover the real outside-request throw; these cover what else
// `after` can throw.
describe("requestDispatch", () => {
  it("schedules a dispatch for after the response", () => {
    requestDispatch();

    expect(afterMock).toHaveBeenCalledWith(expect.any(Function));
  });

  it("lets any other failure to schedule through", () => {
    const failure = new Error(
      "`after()` will not work correctly, because `waitUntil` is not available in the current environment."
    );
    afterMock.mockImplementationOnce(() => {
      throw failure;
    });

    expect(() => requestDispatch()).toThrow(failure);
  });
});
