"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ChevronLeft } from "lucide-react";
import { getInitials } from "@/lib/utils";
import { useBackTarget, type BackTarget } from "@/hooks/use-back-target";
import { SearchBar } from "@/components/search-bar";
import type { WhenFilter, TypeFilter } from "@/lib/types/search";

interface TopNavUser {
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

interface TopNavProps {
  user?: TopNavUser;
}

function SearchBarWithParams() {
  const searchParams = useSearchParams();
  return (
    <SearchBar
      initialQuery={searchParams.get("q") ?? ""}
      initialWhen={(searchParams.get("when") as WhenFilter) ?? undefined}
      initialCategory={searchParams.get("category") ?? ""}
      initialType={(searchParams.get("type") as TypeFilter) ?? "all"}
    />
  );
}

function BackButton({ target }: { target: BackTarget }) {
  const router = useRouter();
  const className =
    "text-primary-foreground hover:bg-primary/80 hover:text-primary-foreground -ml-2";
  const icon = <ChevronLeft className="size-6" />;

  if (target.kind === "link") {
    return (
      <Button variant="ghost" size="icon" className={className} asChild>
        <Link
          href={target.href}
          aria-label="Go back"
          transitionTypes={["nav-back"]}
        >
          {icon}
        </Link>
      </Button>
    );
  }
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => router.back()}
      className={className}
      aria-label="Go back"
    >
      {icon}
    </Button>
  );
}

export function TopNav({ user }: TopNavProps) {
  const backTarget = useBackTarget();

  return (
    <header className="bg-primary pt-safe vt-top-nav sticky top-0 z-50">
      <div className="flex h-14 items-center justify-between px-4">
        {backTarget ? (
          <BackButton target={backTarget} />
        ) : (
          <Link
            href="/"
            transitionTypes={["fade"]}
            className="text-primary-foreground text-xl font-bold tracking-tight"
          >
            1Another
          </Link>
        )}
        {user ? (
          <Button
            variant="ghost"
            size="icon"
            className="hover:bg-primary/80 rounded-full"
            asChild
          >
            <Link href="/profile" aria-label="Profile">
              <Avatar className="size-8">
                <AvatarImage
                  src={user.image ?? ""}
                  alt={user.name ?? "Profile"}
                />
                <AvatarFallback className="bg-primary-foreground text-primary text-xs font-semibold">
                  {getInitials(user.name, user.email)}
                </AvatarFallback>
              </Avatar>
            </Link>
          </Button>
        ) : (
          <Button size="sm" asChild>
            <Link href="/login">Sign in</Link>
          </Button>
        )}
      </div>

      {!backTarget && (
        <div
          data-slot="top-nav-search"
          className="border-border bg-card border-b px-4 py-2.5"
        >
          <Suspense fallback={<SearchBar />}>
            <SearchBarWithParams />
          </Suspense>
        </div>
      )}
    </header>
  );
}
