"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AccessResource } from "@/domains/roles/lib/roles";
import { ReportDrawer } from "./report-drawer";

interface Props {
  userId: string;
  name: string;
  // The Church, Organiser, Series or Event whose people they are among.
  seenOn: AccessResource;
}

export function ReportPersonButton({ userId, name, seenOn }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Report ${name}`}
        onClick={() => setOpen(true)}
      >
        <Flag />
      </Button>
      <ReportDrawer
        open={open}
        onOpenChange={setOpen}
        target={{ type: "USER", id: userId }}
        seenOn={seenOn}
        name={name}
      />
    </>
  );
}
