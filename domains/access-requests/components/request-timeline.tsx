"use client";

import { formatDistanceToNow } from "date-fns";
import { Check, Clock, X } from "lucide-react";
import type { AccessRequestStatus } from "@prisma/client";
import { cn } from "@/lib/utils";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";

interface Props {
  status: AccessRequestStatus;
  createdAt: Date;
  reviewedAt: Date | null;
}

const OUTCOME_LABELS: Partial<Record<AccessRequestStatus, string>> = {
  APPROVED: "Approved",
  DENIED: "Denied",
  CANCELLED: "Cancelled",
  REVOKED: "Revoked",
};

const OUTCOME_COLORS: Partial<Record<AccessRequestStatus, string>> = {
  APPROVED: "text-success",
  DENIED: "text-destructive",
  CANCELLED: "text-muted-foreground",
  REVOKED: "text-muted-foreground",
};

type StepState = "done" | "pending" | "approved" | "stopped";

const DOT_STYLES: Record<
  StepState,
  { className: string; icon: React.ReactNode }
> = {
  done: {
    className: "bg-primary",
    icon: <Check className="text-primary-foreground size-3.5" />,
  },
  pending: {
    className: "border-warning bg-warning/10 border-2",
    icon: <Clock className="text-warning size-3.5" />,
  },
  approved: {
    className: "bg-success",
    icon: <Check className="text-primary-foreground size-3.5" />,
  },
  stopped: {
    className: "bg-muted border-muted-foreground border-2",
    icon: <X className="text-muted-foreground size-3.5" />,
  },
};

interface Step {
  title: string;
  state: StepState;
  titleClassName?: string;
  // A relative time, rendered in the browser's clock.
  at?: Date | null;
  description?: string;
}

export function RequestTimeline({ status, createdAt, reviewedAt }: Props) {
  const isPending = status === "PENDING";

  const steps: Step[] = [
    { title: "Requested", state: "done", at: createdAt },
    isPending
      ? {
          title: "Under review",
          state: "pending",
          description: "Waiting for approval",
        }
      : { title: "Under review", state: "done" },
  ];
  if (!isPending) {
    steps.push({
      title: OUTCOME_LABELS[status] ?? status,
      state: status === "APPROVED" ? "approved" : "stopped",
      titleClassName: OUTCOME_COLORS[status] ?? "text-foreground",
      at: reviewedAt,
    });
  }

  return (
    <ItemGroup>
      {steps.map((step, i) => {
        const dot = DOT_STYLES[step.state];
        const isLast = i === steps.length - 1;
        return (
          <Item
            key={step.title}
            role="listitem"
            className="items-stretch gap-3 p-0"
          >
            <ItemMedia className="flex-col justify-start gap-0 self-stretch group-has-[[data-slot=item-description]]/item:translate-y-0 group-has-[[data-slot=item-description]]/item:self-stretch">
              <div
                className={cn(
                  "flex size-6 items-center justify-center rounded-full",
                  dot.className
                )}
              >
                {dot.icon}
              </div>
              {!isLast && (
                <div className="bg-border my-1 min-h-6 w-px flex-1" />
              )}
            </ItemMedia>
            <ItemContent className={cn("gap-0", !isLast && "pb-4")}>
              <ItemTitle className={step.titleClassName}>
                {step.title}
              </ItemTitle>
              {step.at && (
                <ItemDescription className="text-xs" suppressHydrationWarning>
                  {formatDistanceToNow(step.at, { addSuffix: true })}
                </ItemDescription>
              )}
              {step.description && (
                <ItemDescription className="text-xs">
                  {step.description}
                </ItemDescription>
              )}
            </ItemContent>
          </Item>
        );
      })}
    </ItemGroup>
  );
}
