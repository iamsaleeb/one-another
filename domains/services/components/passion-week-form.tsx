"use client";

import { useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FieldError } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { FloatingBar, FloatingBarInfo } from "@/components/floating-bar";
import { SectionLabel } from "@/components/section-label";
import { addDays, passionWeek, rangeLabel } from "@/lib/coptic-calendar";
import { savePassionWeekAction } from "../actions/services";
import { OTHER, PASSION_WEEK_DAYS, serviceLabel } from "../names";
import { passionDayLabel, type DatedRow } from "../schedule";
import {
  passionWeekSchema,
  type PassionWeekInput,
  type PassionWeekValues,
} from "../validations/services";
import {
  BLANK_SERVICE,
  ServiceDetailFields,
  ServiceNameField,
  ServiceTimeFields,
} from "./service-fields";
import { ServiceForm } from "./service-form";
import { useFreshForm, useSaveService } from "./use-save-service";

type Row = PassionWeekValues["services"][number];

const blank = (name: Row["name"], date: string): Row => ({
  ...BLANK_SERVICE,
  name,
  date,
});

// The week's services to fill in: those saved, and a blank one for each usual
// service not saved yet, in the order of the week.
export function passionWeekRows(from: string, saved: DatedRow[]): Row[] {
  const inOrder = [...saved].sort((a, b) =>
    a.startTime.localeCompare(b.startTime)
  );
  return PASSION_WEEK_DAYS.flatMap(({ services }, i) => {
    const date = addDays(from, i);
    const that = inOrder
      .filter((s) => s.date === date)
      .map(({ id: _id, ...service }) => service as Row);
    return [
      ...services.flatMap((name) => {
        const held = that.filter((s) => s.name === name);
        return held.length > 0 ? held : [blank(name, date)];
      }),
      ...that.filter((s) => !services.includes(s.name)),
    ];
  });
}

// One time a service is held. Its language and note are out of the way until
// they are needed, as a small Church holds each service once.
function ServiceTime({
  position,
  label,
  picksName,
  needsDetails,
  hasDetails,
  onRemove,
}: {
  position: number;
  label: string;
  // Not one of the day's usual services, so the admin says which it is.
  picksName: boolean;
  // Held more than once that day.
  needsDetails: boolean;
  hasDetails: boolean;
  onRemove: () => void;
}) {
  const [opened, setOpened] = useState(hasDetails);
  const prefix = `services.${position}.`;
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-3">
      {picksName && <ServiceNameField prefix={prefix} />}
      <ServiceTimeFields prefix={prefix} />
      {(opened || needsDetails) && <ServiceDetailFields prefix={prefix} />}
      <div className="flex items-center justify-between gap-2">
        {!opened && !needsDetails ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setOpened(true)}
          >
            Language and note
          </Button>
        ) : (
          <span />
        )}
        <Button
          type="button"
          variant="destructive-ghost"
          size="icon-sm"
          onClick={onRemove}
          aria-label={`Remove ${label}`}
        >
          <Trash2 />
        </Button>
      </div>
    </div>
  );
}

interface PassionWeekFormProps {
  churchId: string;
  // Its Lazarus Saturday.
  from: string;
  // The Church's services that week.
  saved: DatedRow[];
}

// The whole of a Church's Passion Week, day by day.
export function PassionWeekForm(props: PassionWeekFormProps) {
  const { formKey, onSaved } = useFreshForm([props.from, props.saved]);
  return <PassionWeekFields key={formKey} {...props} onSaved={onSaved} />;
}

function PassionWeekFields({
  churchId,
  from,
  saved,
  onSaved,
}: PassionWeekFormProps & { onSaved: () => void }) {
  const form = useForm<PassionWeekValues, unknown, PassionWeekInput>({
    resolver: zodResolver(passionWeekSchema),
    defaultValues: {
      from,
      loadedIds: saved.map((s) => s.id),
      services: passionWeekRows(from, saved),
    },
  });
  const { fields, append, insert, remove } = useFieldArray({
    control: form.control,
    name: "services",
  });
  const onSubmit = useSaveService(
    form,
    churchId,
    (data) => savePassionWeekAction(churchId, data),
    onSaved
  );
  const { isSubmitting, errors } = form.formState;
  const week = passionWeek(from);
  const rows = fields.map((row, position) => ({ ...row, position }));

  const time = (row: (typeof rows)[number], usual: boolean, count: number) => (
    <ServiceTime
      key={row.id}
      position={row.position}
      label={serviceLabel(row)}
      picksName={!usual}
      needsDetails={count > 1}
      hasDetails={row.language !== "" || row.note !== ""}
      onRemove={() => remove(row.position)}
    />
  );

  return (
    <ServiceForm
      form={form}
      onSubmit={onSubmit}
      className="flex flex-col gap-6"
    >
      <p className="text-muted-foreground text-sm">
        Fill in the services you hold. Any left without a time won&apos;t be
        shown.
      </p>
      {PASSION_WEEK_DAYS.map(({ services }, i) => {
        const date = addDays(from, i);
        const label = passionDayLabel(week, date);
        const that = rows.filter((row) => row.date === date);
        const others = that.filter((row) => !services.includes(row.name));
        return (
          <section
            key={date}
            aria-label={label}
            className="flex flex-col gap-2"
          >
            <h2 className="px-1 text-lg font-semibold tracking-tight">
              {label}
            </h2>
            {services.map((name) => {
              const held = that.filter((row) => row.name === name);
              const service = serviceLabel({ name, customName: "" });
              return (
                <Card key={name} size="padded">
                  <SectionLabel>{service}</SectionLabel>
                  {held.map((row) => time(row, true, held.length))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      insert(
                        (held.at(-1)?.position ?? rows.length - 1) + 1,
                        blank(name, date),
                        { shouldFocus: false }
                      )
                    }
                    aria-label={`Add another ${service}`}
                  >
                    <Plus />
                    Add another
                  </Button>
                </Card>
              );
            })}
            {others.map((row) => (
              <Card key={row.id} size="padded">
                {time(row, false, 1)}
              </Card>
            ))}
            <Button
              type="button"
              variant="outline"
              onClick={() => append(blank(OTHER, date), { shouldFocus: false })}
            >
              <Plus />
              Add a service
            </Button>
          </section>
        );
      })}
      {/* About them all, such as too many. */}
      <FieldError
        errors={[errors.services?.root, { message: errors.services?.message }]}
      />
      <FloatingBar>
        <FloatingBarInfo label="Passion Week">
          {rangeLabel(week)}
        </FloatingBarInfo>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Spinner />}
          Save
        </Button>
      </FloatingBar>
    </ServiceForm>
  );
}
