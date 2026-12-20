import { format } from "util";

// Any console output fails the test that caused it, so warnings (React's
// act(...) above all) can't pile up behind passing tests. A test that expects
// output says so, and checks it:
//
//   const error = jest.spyOn(console, "error").mockImplementation(() => {});
//   ...
//   expect(error).toHaveBeenCalledWith("Failed to send OTP email:", failure);

const LEVELS = ["error", "warn", "log", "info", "debug"] as const;

const original = { ...console };
let unexpected: string[] = [];

// Also undoes a spy the last test left behind, which would hide later output.
function install() {
  for (const level of LEVELS) {
    console[level] = (...args: unknown[]) => {
      const { stack = "" } = new Error();
      const from = stack.split("\n").slice(2, 8).join("\n");
      unexpected.push(`console.${level}: ${format(...args)}\n${from}`);
    };
  }
}

function check() {
  const found = unexpected;
  unexpected = [];
  install();
  if (found.length > 0)
    throw new Error(
      `Unexpected console output. Fix the cause, or expect it with jest.spyOn (see test/console-guard.ts).\n\n${found.join("\n\n")}`
    );
}

install();
afterEach(check);
// Output from after the last test, such as its cleanup. Anything later than this
// can't fail a test any more, so it goes to the real console to be seen.
afterAll(() => {
  try {
    check();
  } finally {
    Object.assign(console, original);
  }
});
