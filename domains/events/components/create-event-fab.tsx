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

// Only for users who may start an Event from scratch: a Church or Organiser
// role. Event and Series roles add nothing here.
export function CreateEventFAB({
  canCreateEvent,
  canCreateSeries,
}: {
  canCreateEvent: boolean;
  canCreateSeries: boolean;
}) {
  const [open, setOpen] = useState(false);

  if (!canCreateEvent) return null;

  return (
    <div className="bottom-nav-fab vt-fab fixed right-4 z-50">
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild>
          <Button
            size="icon"
            aria-label={open ? "Close menu" : "Create new"}
            className="size-14 rounded-full shadow-lg"
          >
            {open ? (
              <X className="size-6" animate />
            ) : (
              <Plus className="size-6" />
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="end" sideOffset={12}>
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
    </div>
  );
}
