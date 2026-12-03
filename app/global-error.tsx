"use client";

import "./globals.css";
import { ErrorState } from "@/components/error-state";

// Replaces the root layout when that layout itself fails, so it brings its
// own document and styles.
export default function GlobalError(props: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <html lang="en-AU">
      <body className="bg-background text-foreground antialiased">
        <title>Something went wrong — 1Another</title>
        <main className="flex min-h-screen items-center justify-center">
          <ErrorState {...props} />
        </main>
      </body>
    </html>
  );
}
