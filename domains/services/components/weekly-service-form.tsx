"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { DayOfWeek } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  createWeeklyServiceAction,
  saveWeeklyServiceAction,
} from "../actions/services";
import { REGULAR_NAMES } from "../names";
import { DAY_LABELS, type WeeklyRow } from "../schedule";
import {
  weeklyServiceSchema,
  type WeeklyServiceInput,
  type WeeklyServiceValues,
} from "../validations/services";
import {
  BLANK_SERVICE,
  SelectField,
  ServiceFields,
  ServiceNameField,
} from "./service-fields";
import { ServiceForm } from "./service-form";
import { useFreshForm, useSaveService } from "./use-save-service";

const NAMES = [{ options: REGULAR_NAMES }];
const DAYS = [
  {
    options: (Object.keys(DAY_LABELS) as DayOfWeek[]).map((id) => ({
      id,
      label: DAY_LABELS[id],
    })),
  },
];

interface WeeklyServiceFormProps {
  churchId: string;
  service?: WeeklyRow;
}

// Adds a service held every week, or edits one.
export function WeeklyServiceForm(props: WeeklyServiceFormProps) {
  // Its cancelled dates aren't in the form, and change beside it.
  const { formKey, onSaved } = useFreshForm({
    ...props.service,
    cancellations: undefined,
  });
  return <WeeklyFields key={formKey} {...props} onSaved={onSaved} />;
}

function WeeklyFields({
  churchId,
  service,
  onSaved,
}: WeeklyServiceFormProps & { onSaved: () => void }) {
  const form = useForm<WeeklyServiceValues, unknown, WeeklyServiceInput>({
    resolver: zodResolver(weeklyServiceSchema),
    defaultValues: service
      ? (service as WeeklyServiceValues)
      : { ...BLANK_SERVICE, day: "SUNDAY" },
  });
  const onSubmit = useSaveService(
    form,
    churchId,
    (data) =>
      service
        ? saveWeeklyServiceAction(service.id, data)
        : createWeeklyServiceAction(churchId, data),
    onSaved
  );
  const { isSubmitting } = form.formState;

  return (
    <ServiceForm form={form} onSubmit={onSubmit}>
      <ServiceNameField prefix="" names={NAMES} />
      <SelectField name="day" label="Day" groups={DAYS} />
      <ServiceFields prefix="" />
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting && <Spinner />}
        {service ? "Save changes" : "Add service"}
      </Button>
    </ServiceForm>
  );
}
