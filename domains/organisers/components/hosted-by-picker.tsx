"use client";

import { useEffect } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { HostTarget } from "@/domains/roles/lib/host-target";
import {
  CHURCH_ITSELF,
  hostOptions,
  settleHost,
  showsHost,
} from "../lib/host-choice";

interface HostedByPickerProps {
  id?: string;
  // The Church chosen so far, with who may host there.
  target: HostTarget | undefined;
  // The Organiser's id; null is the Church itself.
  value: string | null | undefined;
  // The user picked one.
  onChange: (organiserId: string | null) => void;
  // The form must hold a choice on offer; called when it doesn't, such as
  // when the Church changes. Not the user's doing, so not an edit.
  onSettle: (organiserId: string | null) => void;
  invalid?: boolean;
}

// Hidden when the host can only be the Church itself; locked when the user may
// host under only one Organiser (see Hosted by in GLOSSARY.md).
export function HostedByPicker({
  id,
  target,
  value,
  onChange,
  onSettle,
  invalid,
}: HostedByPickerProps) {
  const options = hostOptions(target);
  const settled = settleHost(target, value);

  useEffect(() => {
    if (target && (value ?? null) !== settled) onSettle(settled);
  }, [target, value, settled, onSettle]);

  if (!showsHost(target)) return null;
  return (
    <Select
      value={settled ?? CHURCH_ITSELF}
      disabled={options.length === 1}
      onValueChange={(v) => onChange(v === CHURCH_ITSELF ? null : v)}
    >
      <SelectTrigger id={id} aria-invalid={invalid}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
