"use client";

import { Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerFooter,
  DrawerClose,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui/item";
import type { getEventAttendees } from "@/domains/events/actions/data";
import { formatDayShort } from "@/lib/datetime";

interface AttendeesDrawerProps {
  attendees: Awaited<ReturnType<typeof getEventAttendees>>;
  requiresRegistration: boolean;
  collectPhone: boolean;
  collectNotes: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  questionCount?: number;
  // The days an Event open to partial days can be attended; empty otherwise.
  partialDays: string[];
}

export function AttendeesDrawer({
  attendees,
  requiresRegistration,
  collectPhone,
  collectNotes,
  open,
  onOpenChange,
  questionCount,
  partialDays,
}: AttendeesDrawerProps) {
  const count = attendees.length;
  const noun = requiresRegistration
    ? count === 1
      ? "registrant"
      : "registrants"
    : count === 1
      ? "attendee"
      : "attendees";

  const showDays = partialDays.length > 0;

  return (
    <Drawer open={open} onOpenChange={onOpenChange} direction="bottom">
      <DrawerContent aria-describedby={undefined}>
        <DrawerHeader>
          <DrawerTitle>
            {count} {noun}
          </DrawerTitle>
        </DrawerHeader>

        <div className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto px-4 pb-2">
          {count === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Users />
                </EmptyMedia>
                <EmptyTitle>No one has signed up yet</EmptyTitle>
              </EmptyHeader>
            </Empty>
          ) : (
            attendees.map((a) => {
              const selectedDays = [...a.selectedDays].sort();

              return (
                <Item
                  key={a.id}
                  variant="muted"
                  size="sm"
                  className="rounded-xl"
                >
                  <ItemContent className="gap-0.5">
                    <ItemTitle className="font-semibold">
                      {a.user.name}
                    </ItemTitle>
                    <ItemDescription className="text-xs">
                      {a.user.email}
                    </ItemDescription>
                    {questionCount != null && questionCount > 0 && (
                      <Badge
                        variant={
                          a._count.responses >= questionCount
                            ? "default"
                            : "outline"
                        }
                        className="w-fit text-xs"
                      >
                        {a._count.responses >= questionCount
                          ? "Answered"
                          : "Partial"}
                      </Badge>
                    )}
                    {collectPhone && a.phone && (
                      <p className="text-muted-foreground text-xs">{a.phone}</p>
                    )}
                    {collectNotes && a.notes && (
                      <p className="text-foreground/70 mt-1 text-xs italic">
                        {a.notes}
                      </p>
                    )}
                    {showDays && (
                      <div className="mt-1.5 flex flex-col gap-1">
                        <p className="text-muted-foreground text-xs font-medium">
                          Attending days:
                        </p>
                        {selectedDays.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {selectedDays.map((day) => (
                              <Badge
                                key={day}
                                variant="soft"
                                className="rounded-md"
                              >
                                {formatDayShort(day)}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <p className="text-muted-foreground text-xs italic">
                            Full camp
                          </p>
                        )}
                      </div>
                    )}
                  </ItemContent>
                </Item>
              );
            })
          )}
        </div>

        <DrawerFooter>
          <DrawerClose asChild>
            <Button variant="outline" className="w-full">
              Close
            </Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
