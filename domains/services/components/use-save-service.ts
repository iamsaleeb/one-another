"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { unreached } from "@/lib/unreached";
import type { SaveResult } from "../types";

export const servicesPath = (churchId: string) =>
  `/churches/${churchId}/services`;

// Next keeps the last screens mounted but hidden, so a form that is opened
// again still holds what it held. Key a form by this to start it again once it
// was saved, or when what it edits has changed. Typing that wasn't saved stays.
export function useFreshForm(edits: unknown) {
  const [saves, setSaves] = useState(0);
  const saved = useRef(false);
  // Cleaned up when the screen is hidden, so nothing changes in view.
  useLayoutEffect(
    () => () => {
      if (!saved.current) return;
      saved.current = false;
      setSaves((n) => n + 1);
    },
    []
  );
  return {
    formKey: `${saves} ${JSON.stringify(edits)}`,
    onSaved: () => {
      saved.current = true;
    },
  };
}

// Submits a service form: back to the Church's services once it is saved, or
// stays and shows why not.
export function useSaveService<Values extends FieldValues, Context, Output>(
  form: UseFormReturn<Values, Context, Output>,
  churchId: string,
  save: (data: Output) => Promise<SaveResult>,
  onSaved: () => void
) {
  const router = useRouter();
  return form.handleSubmit(async (data) => {
    const result: SaveResult = await save(data).catch(unreached);
    if (!result.error && !result.fieldErrors) {
      onSaved();
      router.push(servicesPath(churchId));
      return;
    }
    if (result.error)
      form.setError("root", {
        type: result.stale ? STALE : "server",
        message: result.error,
      });
    Object.entries(result.fieldErrors ?? {}).forEach(([field, messages]) =>
      form.setError(field as Path<Values>, { message: messages[0] })
    );
  });
}

// The type of an error that only loading the page again can solve.
export const STALE = "stale";
