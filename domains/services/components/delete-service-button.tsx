"use client";

import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmActionButton } from "@/components/confirm-action-button";
import {
  deleteDatedServiceAction,
  deleteFeastServiceAction,
  deleteWeeklyServiceAction,
} from "../actions/services";
import { servicesPath } from "./use-save-service";

const KINDS = {
  weekly: {
    remove: deleteWeeklyServiceAction,
    description:
      "It will no longer be listed any week. To skip one week, cancel that date instead.",
  },
  feast: {
    remove: deleteFeastServiceAction,
    description:
      "It will no longer be listed any year. To skip one year, cancel its dates instead.",
  },
  dated: {
    remove: deleteDatedServiceAction,
    description: "It will no longer be listed on the Church's page.",
  },
};

export function DeleteServiceButton({
  churchId,
  serviceId,
  kind,
  label,
}: {
  churchId: string;
  serviceId: string;
  kind: keyof typeof KINDS;
  // The service's name.
  label: string;
}) {
  const router = useRouter();
  return (
    <ConfirmActionButton
      icon={Trash2}
      label="Delete"
      title={`Delete ${label}?`}
      description={KINDS[kind].description}
      destructive
      action={async () => {
        const result = await KINDS[kind].remove(serviceId);
        if (result.error) toast.error(result.error);
        else router.push(servicesPath(churchId));
      }}
    />
  );
}
