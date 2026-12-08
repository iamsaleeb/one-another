"use client";

import { useEffect } from "react";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import type { HostTarget } from "@/domains/roles/lib/host-target";
import { CHURCH_ITSELF, hostOptions, settleHost } from "../lib/host-choice";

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

// Hidden when there is nothing to choose: a small Church with no Organisers,
// or a user who may host in only one way (see Hosted by in GLOSSARY.md).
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

  if (options.length <= 1) return null;
  return (
    <NativeSelect
      id={id}
      wrapperClassName="w-full"
      aria-invalid={invalid}
      value={settled ?? CHURCH_ITSELF}
      onChange={(e) =>
        onChange(e.target.value === CHURCH_ITSELF ? null : e.target.value)
      }
    >
      {options.map((o) => (
        <NativeSelectOption key={o.value} value={o.value}>
          {o.label}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
