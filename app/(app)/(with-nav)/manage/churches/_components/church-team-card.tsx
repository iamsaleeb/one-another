"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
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
  addToChurchTeamAction,
  removeFromChurchTeamAction,
  type ChurchTeamActionState,
} from "@/domains/churches/actions/church-team";
import {
  addToTeamSchema,
  type AddToTeamInput,
} from "@/domains/churches/validations/churches";

interface TeamPerson {
  id: string;
  name: string | null;
  email: string;
}

interface ChurchTeamCardProps {
  church: {
    id: string;
    name: string;
    team: TeamPerson[];
  };
}

export function ChurchTeamCard({ church }: ChurchTeamCardProps) {
  const form = useForm<AddToTeamInput>({
    resolver: zodResolver(addToTeamSchema),
    defaultValues: { churchId: church.id, email: "" },
  });
  const { isSubmitting } = form.formState;
  const [addSuccess, setAddSuccess] = useState<string>();

  const [removeState, setRemoveState] = useState<ChurchTeamActionState>({});
  const [removePending, startRemove] = useTransition();

  const onAdd = form.handleSubmit(async (data) => {
    setAddSuccess(undefined);
    const result = await addToChurchTeamAction(data);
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
        await removeFromChurchTeamAction({
          churchId: church.id,
          targetUserId,
        })
      );
    });
  }

  return (
    <Card size="padded">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{church.name}</h2>
        <Button asChild variant="outline" size="sm">
          <Link href={`/churches/${church.id}/services`}>Services</Link>
        </Button>
      </div>

      {/* Team list */}
      <div className="flex flex-col gap-2">
        <SectionLabel>Team</SectionLabel>
        {church.team.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Nobody on the team yet.
          </p>
        ) : (
          <ItemGroup spacing="sm">
            {church.team.map((member) => (
              <Item key={member.id} role="listitem" className="gap-2 p-0">
                <ItemContent className="gap-0">
                  <ItemTitle variant="truncate">
                    {member.name ?? member.email}
                  </ItemTitle>
                  {member.name && (
                    <ItemDescription className="truncate text-xs">
                      {member.email}
                    </ItemDescription>
                  )}
                </ItemContent>
                <ItemActions>
                  <Button
                    type="button"
                    variant="destructive-ghost"
                    size="icon-sm"
                    disabled={removePending}
                    onClick={() => handleRemove(member.id)}
                    aria-label={`Remove ${member.name ?? member.email}`}
                  >
                    <Trash2 />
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

      {/* Add to team form */}
      <form onSubmit={onAdd} noValidate className="flex flex-col gap-3">
        <Controller
          control={form.control}
          name="email"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={`email-${church.id}`}>
                Add to team by email
              </FieldLabel>
              <ButtonGroup className="w-full">
                <Input
                  id={`email-${church.id}`}
                  type="email"
                  placeholder="name@example.com"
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
// Church's name, its team and the add field.
export function ChurchTeamCardSkeleton() {
  return (
    <Card size="padded">
      <Skeleton className="h-6 w-48" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-5 w-40" />
      </div>
      <FieldSkeleton />
    </Card>
  );
}
