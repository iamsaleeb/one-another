"use client";

import Link from "next/link";
import { CalendarPlus, Plus, Repeat } from "lucide-react";
import { useState } from "react";
import { X } from "@/components/animate-ui/icons/x";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// The + in the top bar. Only for users who may start an Event from scratch: a Church or Organiser
// role. Event and Series roles add nothing here.
export function CreateMenu({
  canCreateEvent,
  canCreateSeries,
}: {
  canCreateEvent: boolean;
  canCreateSeries: boolean;
}) {
  const [open, setOpen] = useState(false);

  if (!canCreateEvent) return null;

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          size="icon"
          className="rounded-full"
          aria-label={open ? "Close menu" : "Create new"}
        >
          {open ? (
            <X className="size-5" animate />
          ) : (
            <Plus className="size-5" />
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {canCreateSeries && (
          <DropdownMenuItem asChild>
            <Link href="/series/create">
              <Repeat className="text-primary" />
              New Series
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild>
          <Link href="/events/create">
            <CalendarPlus className="text-primary" />
            New Event
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
