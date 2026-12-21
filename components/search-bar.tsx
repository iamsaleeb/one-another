"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { TIME_ZONE_COOKIE } from "@/lib/search-range";
import { browserTimeZone } from "@/lib/datetime";
import { searchUrl } from "@/lib/search-url";
import type { SearchParams } from "@/lib/validations/search";

const NO_SEARCH: SearchParams = { type: "all", following: false };

// The words to search for. The filters are chips on the Home page (see
// SearchFilters), kept as the words change.
export function SearchBar({ params = NO_SEARCH }: { params?: SearchParams }) {
  const router = useRouter();
  const initialQuery = params.q ?? "";
  const [query, setQuery] = useState(initialQuery);

  // Sync with URL changes (e.g. back/forward navigation). Adjusting state
  // during render avoids the extra render pass a syncing effect would cause.
  const [prevQuery, setPrevQuery] = useState(initialQuery);
  if (prevQuery !== initialQuery) {
    setPrevQuery(initialQuery);
    setQuery(initialQuery);
  }

  // Tell the server this browser's timezone, so "Today" and "This Weekend"
  // are the searcher's days.
  useEffect(() => {
    const zone = browserTimeZone();
    document.cookie = `${TIME_ZONE_COOKIE}=${encodeURIComponent(zone)}; path=/; max-age=31536000; samesite=lax`;
  }, []);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    router.push(searchUrl({ ...params, q: query }));
  }

  function handleClear() {
    setQuery("");
    router.push(searchUrl({ ...params, q: undefined, type: "all" }));
  }

  return (
    <form onSubmit={handleSubmit} className="w-full">
      <InputGroup className="bg-muted/60 h-10 rounded-full border-0 shadow-none has-[[data-slot=input-group-control]:focus-visible]:ring-0">
        <InputGroupAddon>
          <Search />
        </InputGroupAddon>
        <InputGroupInput
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search events & churches…"
          enterKeyHint="search"
        />
        <InputGroupAddon align="inline-end" className="pr-1">
          {query && (
            <InputGroupButton
              size="icon-xs"
              onClick={handleClear}
              className="rounded-full"
              aria-label="Clear search"
            >
              <X />
            </InputGroupButton>
          )}
          <InputGroupButton
            type="submit"
            variant="default"
            size="icon-sm"
            className="rounded-full"
            aria-label="Search"
          >
            <Search />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </form>
  );
}
