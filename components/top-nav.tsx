"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ChevronLeft } from "lucide-react";
import { getInitials } from "@/lib/utils";
import { useBackTarget, type BackTarget } from "@/hooks/use-back-target";
import {
  useShownPathname,
  useShownSearchParams,
} from "@/hooks/use-shown-address";
import { Brand } from "@/components/brand";
import { SearchBar } from "@/components/search-bar";
import type { WhenFilter, TypeFilter } from "@/lib/types/search";

interface TopNavUser {
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

interface TopNavProps {
  user?: TopNavUser;
  // Shown before the profile picture, such as the create menu. Left out on
  // screens with a back arrow, which have a job of their own.
  actions?: React.ReactNode;
}

// The screens search looks through. Elsewhere it would lead away from what
// the user is doing.
const SEARCH_SCREENS = ["/", "/churches"];

function SearchBarWithParams() {
  const searchParams = useShownSearchParams();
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
  const className = "-ml-2";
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

export function TopNav({ user, actions }: TopNavProps) {
  const pathname = useShownPathname();
  const backTarget = useBackTarget();

  return (
    <header className="bg-background/90 pt-safe vt-top-nav sticky top-0 z-50 backdrop-blur-lg">
      <div className="flex h-14 items-center justify-between px-4">
        {backTarget ? (
          <BackButton target={backTarget} />
        ) : (
          <Link href="/" className="touch-hitbox" transitionTypes={["fade"]}>
            <Brand />
          </Link>
        )}
        <div className="flex items-center gap-2">
          {!backTarget && actions}
          {user ? (
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full"
              asChild
            >
              <Link href="/profile" aria-label="Profile">
                <Avatar className="size-8">
                  <AvatarImage
                    src={user.image ?? ""}
                    alt={user.name ?? "Profile"}
                  />
                  <AvatarFallback className="bg-tone text-tone-foreground text-xs font-semibold">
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
      </div>

      {SEARCH_SCREENS.includes(pathname) && (
        <div data-slot="top-nav-search" className="px-4 pb-3">
          <Suspense fallback={<SearchBar />}>
            <SearchBarWithParams />
          </Suspense>
        </div>
      )}
    </header>
  );
}
