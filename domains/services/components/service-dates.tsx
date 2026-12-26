"use client";

import { useState, useTransition } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui/item";
import { ListCard } from "@/components/list-card";
import { formatDay } from "@/lib/coptic-calendar";
import {
  cancelFeastDateAction,
  cancelWeeklyDateAction,
  restoreFeastDateAction,
  restoreWeeklyDateAction,
} from "../actions/services";

const ACTIONS = {
  weekly: { cancel: cancelWeeklyDateAction, restore: restoreWeeklyDateAction },
  feast: { cancel: cancelFeastDateAction, restore: restoreFeastDateAction },
};
const NOTES = {
  weekly: "Members see the dates it is not on beside its time.",
  feast: "It is still held the year after.",
};

// The next dates of a service that repeats, each of which can be called off, such
// as the Sunday after a late feast.
export function ServiceDates({
  kind,
  serviceId,
  dates,
}: {
  kind: keyof typeof ACTIONS;
  serviceId: string;
  dates: Array<{ date: string; cancelled: boolean }>;
}) {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function toggle(date: string, cancelled: boolean) {
    startTransition(async () => {
      const result = cancelled
        ? await ACTIONS[kind].restore(serviceId, date)
        : await ACTIONS[kind].cancel(serviceId, date);
      setError(result.error);
    });
  }

  return (
    <div className="flex flex-col gap-2">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <ListCard title="Not on a date" note={NOTES[kind]}>
        {dates.map(({ date, cancelled }) => (
          <Item key={date} size="sm" role="listitem">
            <ItemContent>
              <ItemTitle>{formatDay(date)}</ItemTitle>
              {cancelled && <ItemDescription>Not on</ItemDescription>}
            </ItemContent>
            <ItemActions>
              <Button
                type="button"
                size="sm"
                variant={cancelled ? "outline" : "destructive-outline"}
                disabled={pending}
                onClick={() => toggle(date, cancelled)}
                aria-label={`${cancelled ? "Undo" : "Cancel"} ${formatDay(date)}`}
              >
                {cancelled ? "Undo" : "Cancel"}
              </Button>
            </ItemActions>
          </Item>
        ))}
      </ListCard>
    </div>
  );
}
