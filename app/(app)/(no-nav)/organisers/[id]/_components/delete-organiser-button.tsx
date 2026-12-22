"use client";

import { Trash2 } from "lucide-react";
import { ConfirmActionButton } from "@/components/confirm-action-button";
import { deleteOrganiserAction } from "@/domains/organisers/actions/organisers";

export function DeleteOrganiserButton({
  organiserId,
  churchName,
}: {
  organiserId: string;
  churchName: string;
}) {
  return (
    <ConfirmActionButton
      icon={Trash2}
      label="Delete organiser"
      title="Delete this organiser?"
      description={`Its events and series stay, hosted by ${churchName} itself. Its Admins and Team lose their roles on it. This can't be undone.`}
      destructive
      action={deleteOrganiserAction.bind(null, organiserId)}
    />
  );
}
