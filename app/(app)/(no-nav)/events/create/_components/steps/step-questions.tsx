// app/(app)/events/create/_components/steps/step-questions.tsx
"use client";

import { useState } from "react";
import { useFormContext, useFieldArray } from "react-hook-form";
import { Lock, Plus } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Item,
  ItemContent,
  ItemFooter,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import { ListItemControls } from "@/domains/events/components/list-item-controls";
import { QuestionDrawer } from "./question-drawer";
import {
  READY_MADE_QUESTIONS,
  TYPE_LABELS,
  type QuestionType,
  type QuestionInput,
  type LibraryItem,
} from "@/domains/events/questions/validations";
import type { CreateEventInput } from "@/domains/events/validations/event";

interface StepQuestionsProps {
  libraryItems: LibraryItem[];
  // Questions someone has answered: these can't be changed or removed.
  answeredIds?: string[];
  // Once anyone has registered, new or changed questions must be optional.
  hasAttendees?: boolean;
}

export function StepQuestions({
  libraryItems,
  answeredIds = [],
  hasAttendees = false,
}: StepQuestionsProps) {
  const form = useFormContext<CreateEventInput>();
  const { fields, append, remove, update, move } = useFieldArray({
    control: form.control,
    name: "questions",
    // Its default, "id", would hide each question's own id.
    keyName: "key",
  });
  const isAnswered = (q: { id?: string }) =>
    q.id !== undefined && answeredIds.includes(q.id);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [drawerKey, setDrawerKey] = useState(0);

  function handleSave(q: Omit<QuestionInput, "order">) {
    if (editingIndex !== null) {
      update(editingIndex, { ...q, order: editingIndex });
    } else {
      append({ ...q, order: fields.length });
    }
    setEditingIndex(null);
  }

  function openEdit(index: number) {
    setEditingIndex(index);
    setDrawerKey((k) => k + 1);
    setDrawerOpen(true);
  }

  function openAdd() {
    setEditingIndex(null);
    setDrawerKey((k) => k + 1);
    setDrawerOpen(true);
  }

  const readyMade = READY_MADE_QUESTIONS.filter(
    (q) => !fields.some((f) => f.type === q.type && f.label === q.label)
  );

  return (
    <div className="flex flex-col gap-5">
      {hasAttendees && (
        <Alert>
          <Lock />
          <AlertDescription>
            People have already registered. Questions they&apos;ve answered
            can&apos;t be changed or removed, and new or changed ones must be
            optional.
          </AlertDescription>
        </Alert>
      )}

      <FieldSet className="gap-3">
        <FieldLegend>Questions</FieldLegend>

        {fields.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No questions added yet.
          </p>
        ) : (
          <ItemGroup spacing="sm">
            {fields.map((field, index) => (
              <Item key={field.key} role="listitem" variant="outline" size="sm">
                <ItemContent>
                  <ItemTitle className="line-clamp-2">{field.label}</ItemTitle>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="secondary">
                      {TYPE_LABELS[field.type as QuestionType]}
                    </Badge>
                    {field.required && (
                      <Badge variant="outline">Required</Badge>
                    )}
                  </div>
                </ItemContent>
                <ItemFooter className="justify-end">
                  <ListItemControls
                    name={`question ${index + 1}`}
                    index={index}
                    count={fields.length}
                    onMove={(to) => move(index, to)}
                    onEdit={() => openEdit(index)}
                    onRemove={() => remove(index)}
                    locked={isAnswered(field)}
                  />
                </ItemFooter>
              </Item>
            ))}
          </ItemGroup>
        )}

        <div className="flex flex-col gap-2">
          {readyMade.map((q) => (
            <Button
              key={q.label}
              type="button"
              variant="outline"
              onClick={() => append({ ...q, order: fields.length })}
            >
              <Plus />
              {q.label}
            </Button>
          ))}
          <Button type="button" variant="outline" onClick={openAdd}>
            <Plus />
            Add question
          </Button>
        </div>
      </FieldSet>

      <QuestionDrawer
        key={drawerKey}
        open={drawerOpen}
        onOpenChange={(o) => {
          setDrawerOpen(o);
          if (!o) setEditingIndex(null);
        }}
        initial={
          editingIndex !== null ? (fields[editingIndex] as QuestionInput) : null
        }
        libraryItems={libraryItems}
        optionalOnly={hasAttendees}
        onSave={handleSave}
      />
    </div>
  );
}
