"use client";

import { useRouter } from "next/navigation";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import type { ActionResult } from "@/lib/types/action";

export const servicesPath = (churchId: string) =>
  `/churches/${churchId}/services`;

// Submits a service form: back to the Church's services once it is saved, or
// stays and shows why not.
export function useSaveService<Values extends FieldValues, Context, Output>(
  form: UseFormReturn<Values, Context, Output>,
  churchId: string,
  save: (data: Output) => Promise<ActionResult>
) {
  const router = useRouter();
  return form.handleSubmit(async (data) => {
    const result = await save(data);
    if (!result.error && !result.fieldErrors) {
      router.push(servicesPath(churchId));
      return;
    }
    if (result.error) form.setError("root", { message: result.error });
    Object.entries(result.fieldErrors ?? {}).forEach(([field, messages]) =>
      form.setError(field as Path<Values>, { message: messages[0] })
    );
  });
}
