"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { turnOnPush, usePushPermission } from "../lib/push-permission";
import { isSnoozed, snooze } from "../lib/snooze";

const DISMISS_DAYS = 30;

interface PushOffCardProps {
  // Whether it can be put away for a while.
  dismissible?: boolean;
  className?: string;
}

// Says that this phone shows no pushes, and turns them on. Nothing on the web
// or once they are on.
export function PushOffCard({ dismissible, className }: PushOffCardProps) {
  const permission = usePushPermission();
  const [dismissed, setDismissed] = useState(false);

  if (permission === "unknown" || permission === "granted") return null;
  if (dismissible && (dismissed || isSnoozed("push-card"))) return null;

  return (
    <Card size="compact" className={className}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <CardTitle>Notifications are off</CardTitle>
          <CardDescription>
            You won&apos;t get reminders or changes to your events on this
            phone.
          </CardDescription>
        </div>
        {dismissible && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Dismiss"
            onClick={() => {
              snooze("push-card", DISMISS_DAYS);
              setDismissed(true);
            }}
          >
            <X />
          </Button>
        )}
      </div>
      <Button size="sm" className="self-start" onClick={() => turnOnPush()}>
        Turn on
      </Button>
    </Card>
  );
}
