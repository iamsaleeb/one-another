"use client";

import { ErrorState } from "@/components/error-state";

// Inside the app shell, so the navigation stays usable.
export default function AppError(props: { error: unknown; retry: () => void }) {
  return <ErrorState {...props} />;
}
