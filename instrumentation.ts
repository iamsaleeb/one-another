import { registerOTel } from "@vercel/otel";
import type { Instrumentation } from "next";

export function register() {
  registerOTel({ serviceName: "one-another" });
}

// Every server error as one line that names where it happened, so the
// function logs can be searched and alerted on. The digest is what a user's
// error page carries, tying their report to this line. Request headers are
// left out: they hold the session cookie.
export const onRequestError: Instrumentation.onRequestError = (
  err,
  request,
  context
) => {
  const error = err instanceof Error ? err : new Error(String(err));
  const digest =
    typeof err === "object" && err !== null && "digest" in err
      ? String(err.digest)
      : undefined;
  console.error(
    "[request-error]",
    JSON.stringify({
      message: error.message,
      digest,
      method: request.method,
      path: request.path.split("?")[0],
      routePath: context.routePath,
      routeType: context.routeType,
    }),
    error.stack
  );
};
