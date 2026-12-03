import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";

export const metadata = { title: "Page not found" };

// Unmatched URLs and notFound() calls with no closer not-found page. A Server
// Component on purpose: it ships with every route.
export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center">
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Page not found</EmptyTitle>
          <EmptyDescription>
            This page doesn&apos;t exist, or it has been removed.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild variant="outline" size="sm">
            <Link href="/">Go home</Link>
          </Button>
        </EmptyContent>
      </Empty>
    </main>
  );
}
