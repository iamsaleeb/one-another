"use client";

import { useTransition } from "react";
import { LogOut } from "lucide-react";
import { Item, ItemContent, ItemMedia, ItemTitle } from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";
import { storedDeviceId } from "@/domains/notifications/lib/device-id";
import { signOutAction } from "../actions/auth";

// Signs out and withdraws this device from pushes, so a shared device stops
// getting the signed-out user's notifications.
export function SignOutButton() {
  const [isPending, startTransition] = useTransition();

  return (
    <Item size="sm" className="w-full text-left" asChild>
      <button
        type="button"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            await signOutAction(storedDeviceId());
          })
        }
      >
        <ItemMedia variant="tone">
          {isPending ? <Spinner /> : <LogOut />}
        </ItemMedia>
        <ItemContent>
          <ItemTitle>Sign out</ItemTitle>
        </ItemContent>
      </button>
    </Item>
  );
}
