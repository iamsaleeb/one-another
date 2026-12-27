"use client";

import { Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/empty-state";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerFooter,
  DrawerClose,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { requesterName } from "@/domains/access-requests/lib/labels";
import type { getEventAttendees } from "@/domains/events/actions/data";
import { ReportPersonButton } from "@/domains/moderation/components/report-person-button";
import { formatDayShort } from "@/lib/datetime";

interface AttendeesDrawerProps {
  eventId: string;
  // Whoever is looking.
  userId: string | null;
  attendees: Awaited<ReturnType<typeof getEventAttendees>>;
  requiresRegistration: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  questionCount?: number;
  // The days an Event open to partial days can be attended; empty otherwise.
  partialDays: string[];
}

export function AttendeesDrawer({
  eventId,
  userId,
  attendees,
  requiresRegistration,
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

        <DrawerBody className="gap-3">
          {count === 0 ? (
            <EmptyState icon={<Users />} title="No one has signed up yet" />
          ) : (
            <ItemGroup spacing="sm">
              {attendees.map((a) => {
                const selectedDays = [...a.selectedDays].sort();

                return (
                  <Item key={a.id} role="listitem" variant="outline" size="sm">
                    <ItemContent className="gap-0.5">
                      <ItemTitle className="font-semibold">
                        {a.user.name}
                      </ItemTitle>
                      <ItemDescription className="text-xs">
                        {a.user.email}
                      </ItemDescription>
                      {questionCount != null && questionCount > 0 && (
                        <Badge variant="outline" className="w-fit text-xs">
                          {a.answerCount} of {questionCount} answered
                        </Badge>
                      )}
                      {a.phones.map((phone) => (
                        <p
                          key={phone.id}
                          className="text-muted-foreground text-xs"
                        >
                          {phone.answer}
                        </p>
                      ))}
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
                              All days
                            </p>
                          )}
                        </div>
                      )}
                    </ItemContent>
                    {a.user.id !== userId && (
                      <ItemActions>
                        <ReportPersonButton
                          userId={a.user.id}
                          name={requesterName(a.user.name)}
                          seenOn={{ type: "EVENT", id: eventId }}
                        />
                      </ItemActions>
                    )}
                  </Item>
                );
              })}
            </ItemGroup>
          )}
        </DrawerBody>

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
