"use client";

import type {
  AccessRequestStatus,
  GrantRole,
  ResourceType,
} from "@prisma/client";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { MyRequestView } from "./my-request-view";

interface MyRequest {
  id: string;
  status: AccessRequestStatus;
  createdAt: Date;
  reviewedAt: Date | null;
  message: string | null;
  // The role an approval gave, if any.
  grantedRole?: GrantRole | null;
}

interface Props {
  open: boolean;
  onClose: () => void;
  resourceType: ResourceType;
  resourceId: string;
  resourceName: string;
  myRequest: MyRequest | null;
}

function drawerTitle(status: AccessRequestStatus | null): string {
  if (status === "PENDING") return "Your request";
  if (status === "APPROVED") return "Access granted";
  return "Help out";
}

export function MyRequestDrawer({
  open,
  onClose,
  resourceType,
  resourceId,
  resourceName,
  myRequest,
}: Props) {
  return (
    <Drawer
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{drawerTitle(myRequest?.status ?? null)}</DrawerTitle>
        </DrawerHeader>
        <DrawerBody className="pb-6">
          <MyRequestView
            resourceType={resourceType}
            resourceId={resourceId}
            resourceName={resourceName}
            myRequest={myRequest}
            onClose={onClose}
          />
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  );
}
