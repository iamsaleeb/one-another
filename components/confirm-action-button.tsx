"use client";

import { useState, useTransition } from "react";
import type { LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface ConfirmActionButtonProps {
  icon: LucideIcon;
  // The trigger's accessible name, and the confirm button's text.
  label: string;
  title: string;
  description: string;
  destructive?: boolean;
  // A server action that redirects when it's done, or says why it was refused.
  action: () => Promise<{ error: string } | void>;
}

// An icon button that asks before running a server action.
export function ConfirmActionButton({
  icon: Icon,
  label,
  title,
  description,
  destructive,
  action,
}: ConfirmActionButtonProps) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const run = () =>
    startTransition(async () => {
      const refused = await action();
      if (!refused) return;
      toast.error(refused.error);
      setOpen(false);
    });

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button
          variant={destructive ? "destructive-outline" : "outline"}
          size="icon"
          aria-label={label}
        >
          <Icon />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant={destructive ? "destructive" : "default"}
            disabled={pending}
            onClick={(e) => {
              // Stay open until the action redirects away.
              e.preventDefault();
              run();
            }}
          >
            {pending && <Spinner />}
            {label}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
