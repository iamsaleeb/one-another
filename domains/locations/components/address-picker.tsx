"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronsUpDown, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { randomId } from "@/lib/random-id";
import { MIN_SEARCH_TEXT } from "../config";
import {
  chooseAddressAction,
  suggestAddressesAction,
} from "../actions/addresses";
import type { AddressChoice } from "../lib/place";
import type { Suggestion } from "../provider/types";

// Each request counts towards a daily limit, so wait for a pause in typing.
const DEBOUNCE_MS = 350;

interface AddressPickerProps {
  id?: string;
  value: AddressChoice | null | undefined;
  onChange: (address: AddressChoice) => void;
  invalid?: boolean;
  disabled?: boolean;
}

// An address can only be chosen from the list, never typed in, so every one
// has coordinates.
export function AddressPicker({
  id,
  value,
  onChange,
  invalid,
  disabled,
}: AddressPickerProps) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [found, setFound] = useState<{
    text: string;
    suggestions: Suggestion[];
    error?: string;
  }>();
  const [choosing, setChoosing] = useState(false);
  // One search and the choice that ends it, which Google counts together.
  const session = useRef("");
  // Counts choices, so one given up on by closing the list is ignored.
  const choice = useRef(0);

  const query = text.trim();
  const searchable = query.length >= MIN_SEARCH_TEXT;
  // Results for what was typed before don't count as an answer.
  const searching = searchable && found?.text !== query;

  useEffect(() => {
    if (!open || !searchable) return;
    let stale = false;
    const timer = setTimeout(async () => {
      let result: Awaited<ReturnType<typeof suggestAddressesAction>>;
      try {
        result = await suggestAddressesAction({
          text: query,
          session: session.current,
        });
      } catch {
        result = { error: "Couldn't search. Check your connection." };
      }
      if (stale) return;
      setFound(
        "error" in result
          ? { text: query, suggestions: [], error: result.error }
          : { text: query, suggestions: result.suggestions }
      );
    }, DEBOUNCE_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [open, query, searchable]);

  const handleOpenChange = (next: boolean) => {
    if (next) session.current = randomId();
    choice.current++;
    setChoosing(false);
    setOpen(next);
    setText("");
    setFound(undefined);
  };

  const choose = async (placeId: string) => {
    const mine = ++choice.current;
    setChoosing(true);
    try {
      const result = await chooseAddressAction({
        placeId,
        session: session.current,
      });
      if (mine !== choice.current) return;
      // The look-up ended the session, whatever it found.
      session.current = randomId();
      if ("error" in result) {
        setFound({ text: query, suggestions: [], error: result.error });
        return;
      }
      onChange(result.address);
      handleOpenChange(false);
    } catch {
      if (mine !== choice.current) return;
      setFound({
        text: query,
        suggestions: [],
        error: "Couldn't choose that address. Check your connection.",
      });
    } finally {
      if (mine === choice.current) setChoosing(false);
    }
  };

  const suggestions = searchable ? (found?.suggestions ?? []) : [];

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={invalid}
          disabled={disabled}
          className="h-auto min-h-9 w-full justify-between py-2 text-left font-normal whitespace-normal"
        >
          {value?.label ?? (
            <span className="text-muted-foreground">Search for an address</span>
          )}
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) p-0"
      >
        {/* Google has already matched and ordered them. */}
        <Command shouldFilter={false}>
          <CommandInput
            aria-label="Search for an address"
            placeholder="Start typing an address"
            value={text}
            onValueChange={setText}
            // Not disabled, which would take the focus away.
            readOnly={choosing}
          />
          <CommandList>
            {searching || choosing ? (
              <div className="flex justify-center py-6">
                <Spinner />
              </div>
            ) : (
              <CommandEmpty role="status">
                {!searchable
                  ? `Type at least ${MIN_SEARCH_TEXT} letters`
                  : (found?.error ??
                    "No address found. Check the spelling, or search for a place by name.")}
              </CommandEmpty>
            )}
            {!choosing && suggestions.length > 0 && (
              <CommandGroup>
                {suggestions.map((s) => (
                  <CommandItem
                    key={s.placeId}
                    value={s.placeId}
                    onSelect={() => choose(s.placeId)}
                  >
                    <MapPin />
                    <span className="flex min-w-0 flex-col">
                      <span>{s.main}</span>
                      <span className="text-muted-foreground text-xs">
                        {s.secondary}
                      </span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
          {/* Google requires its name beside its suggestions, untranslated. */}
          <p
            className="text-muted-foreground border-t px-3 py-1.5 text-right text-xs"
            translate="no"
          >
            Google Maps
          </p>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
