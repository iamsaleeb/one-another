"use client";

import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmActionButton } from "@/components/confirm-action-button";
import {
  deleteDatedServiceAction,
  deleteWeeklyServiceAction,
} from "../actions/services";
import { servicesPath } from "./use-save-service";

export function DeleteServiceButton({
  churchId,
  serviceId,
  kind,
  label,
}: {
  churchId: string;
  serviceId: string;
  kind: "weekly" | "dated";
  // The service's name.
  label: string;
}) {
  const router = useRouter();
  return (
    <ConfirmActionButton
      icon={Trash2}
      label="Delete"
      title={`Delete ${label}?`}
      description={
        kind === "weekly"
          ? "It will no longer be listed any week. To skip one week, cancel that date instead."
          : "It will no longer be listed on the Church's page."
      }
      destructive
      action={async () => {
        const result =
          kind === "weekly"
            ? await deleteWeeklyServiceAction(serviceId)
            : await deleteDatedServiceAction(serviceId);
        if (result.error) toast.error(result.error);
        else router.push(servicesPath(churchId));
      }}
    />
  );
}
