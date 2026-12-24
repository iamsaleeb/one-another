"use client";

import { ChevronDown, ChevronUp, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ListItemControlsProps {
  // What the buttons act on, read out with each: "question 2".
  name: string;
  index: number;
  count: number;
  // Left out when the order doesn't matter.
  onMove?: (to: number) => void;
  onEdit?: () => void;
  onRemove: () => void;
  // Can be moved, but not edited or removed.
  locked?: boolean;
}

// The buttons on one item of a list being edited.
export function ListItemControls({
  name,
  index,
  count,
  onMove,
  onEdit,
  onRemove,
  locked = false,
}: ListItemControlsProps) {
  return (
    <div className="flex gap-2">
      {onMove && (
        <>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={index === 0}
            onClick={() => onMove(index - 1)}
            aria-label={`Move ${name} up`}
          >
            <ChevronUp />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={index === count - 1}
            onClick={() => onMove(index + 1)}
            aria-label={`Move ${name} down`}
          >
            <ChevronDown />
          </Button>
        </>
      )}
      {onEdit && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          disabled={locked}
          onClick={onEdit}
          aria-label={`Edit ${name}`}
        >
          <Pencil />
        </Button>
      )}
      <Button
        type="button"
        variant="destructive-ghost"
        size="icon-sm"
        disabled={locked}
        onClick={onRemove}
        aria-label={`Remove ${name}`}
      >
        <Trash2 />
      </Button>
    </div>
  );
}
