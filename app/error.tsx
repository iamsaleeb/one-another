"use client";

import { ErrorState } from "@/components/error-state";

// Errors outside the app shell: sign-in, onboarding and the legal pages.
export default function RootError(props: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center">
      <ErrorState {...props} />
    </main>
  );
}
