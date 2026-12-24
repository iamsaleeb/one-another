import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";

export const metadata = { title: "Page not found" };

// Unmatched URLs and notFound() calls with no closer not-found page. A Server
// Component on purpose: it ships with every route.
export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center">
      <EmptyState
        title="Page not found"
        description="This page doesn't exist, or it has been removed."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href="/">Go home</Link>
          </Button>
        }
      />
    </main>
  );
}
