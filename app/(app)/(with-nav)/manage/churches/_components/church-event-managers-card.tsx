"use client";

import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2, CircleAlert } from "lucide-react";
import { CircleCheck } from "@/components/animate-ui/icons/circle-check";
import { SectionLabel } from "@/components/section-label";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { FieldSkeleton } from "@/components/route-skeletons";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { ButtonGroup } from "@/components/ui/button-group";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
  addEventManagerToChurchAction,
  removeEventManagerFromChurchAction,
  type EventManagerActionState,
} from "@/domains/churches/actions/event-managers";
import {
  addEventManagerSchema,
  type AddEventManagerInput,
} from "@/domains/churches/validations/churches";

interface EventManager {
  id: string;
  name: string | null;
  email: string;
}

interface ChurchEventManagersCardProps {
  church: {
    id: string;
    name: string;
    eventManagers: EventManager[];
  };
}

export function ChurchEventManagersCard({
  church,
}: ChurchEventManagersCardProps) {
  const form = useForm<AddEventManagerInput>({
    resolver: zodResolver(addEventManagerSchema),
    defaultValues: { churchId: church.id, email: "" },
  });
  const { isSubmitting } = form.formState;
  const [addSuccess, setAddSuccess] = useState<string>();

  const [removeState, setRemoveState] = useState<EventManagerActionState>({});
  const [removePending, startRemove] = useTransition();

  const onAdd = form.handleSubmit(async (data) => {
    setAddSuccess(undefined);
    const result = await addEventManagerToChurchAction(data);
    if (result.error) {
      form.setError("email", { message: result.error });
      return;
    }
    form.reset({ churchId: church.id, email: "" });
    setAddSuccess(result.success);
  });

  function handleRemove(targetUserId: string) {
    startRemove(async () => {
      setRemoveState(
        await removeEventManagerFromChurchAction({
          churchId: church.id,
          targetUserId,
        })
      );
    });
  }

  return (
    <Card className="gap-5 p-5">
      <h2 className="text-base font-semibold">{church.name}</h2>

      {/* Event managers list */}
      <div className="flex flex-col gap-2">
        <SectionLabel>Event managers</SectionLabel>
        {church.eventManagers.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No event managers assigned yet.
          </p>
        ) : (
          <ItemGroup spacing="sm">
            {church.eventManagers.map((manager) => (
              <Item key={manager.id} role="listitem" className="gap-2 p-0">
                <ItemContent className="gap-0">
                  <ItemTitle variant="truncate">
                    {manager.name ?? manager.email}
                  </ItemTitle>
                  {manager.name && (
                    <ItemDescription className="truncate text-xs">
                      {manager.email}
                    </ItemDescription>
                  )}
                </ItemContent>
                <ItemActions>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-destructive hover:text-destructive size-8 shrink-0"
                    disabled={removePending}
                    onClick={() => handleRemove(manager.id)}
                    aria-label={`Remove ${manager.name ?? manager.email}`}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
        )}
        {removeState.error && (
          <Alert variant="destructive" className="px-3 py-2 text-xs">
            <CircleAlert />
            <AlertDescription>{removeState.error}</AlertDescription>
          </Alert>
        )}
        {removeState.success && (
          <Alert variant="success" className="px-3 py-2 text-xs">
            <CircleCheck animate />
            <AlertDescription>{removeState.success}</AlertDescription>
          </Alert>
        )}
      </div>

      {/* Add event manager form */}
      <form onSubmit={onAdd} noValidate className="flex flex-col gap-3">
        <Controller
          control={form.control}
          name="email"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={`email-${church.id}`}>
                Add event manager by email
              </FieldLabel>
              <ButtonGroup className="w-full">
                <Input
                  id={`email-${church.id}`}
                  type="email"
                  placeholder="manager@example.com"
                  disabled={isSubmitting}
                  aria-invalid={fieldState.invalid}
                  {...field}
                />
                <Button type="submit" disabled={isSubmitting}>
                  Add
                </Button>
              </ButtonGroup>
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        {addSuccess && <p className="text-success text-xs">{addSuccess}</p>}
      </form>
    </Card>
  );
}

// The card while it loads: same Card and spacing, placeholders for the
// Church's name, its Event managers and the add field.
export function ChurchEventManagersCardSkeleton() {
  return (
    <Card className="gap-5 p-5">
      <Skeleton className="h-6 w-48" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-5 w-40" />
      </div>
      <FieldSkeleton />
    </Card>
  );
}
