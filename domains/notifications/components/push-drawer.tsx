"use client";

import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { turnOnPush, usePushOffer } from "../lib/push-permission";

// Asks before the system does, since an iPhone's own dialog shows only once:
// "Not now" here leaves it to be asked another day. Opened by offerPush().
export function PushDrawer() {
  const { offered, close } = usePushOffer();

  return (
    <Drawer
      open={offered}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Get reminders and updates?</DrawerTitle>
          <DrawerDescription>
            We&apos;ll let you know before your events start, and if anything
            changes.
          </DrawerDescription>
        </DrawerHeader>
        <DrawerFooter>
          <Button
            onClick={() => {
              close();
              void turnOnPush();
            }}
          >
            Turn on
          </Button>
          <Button variant="outline" onClick={close}>
            Not now
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
