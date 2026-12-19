// app/(app)/events/create/_components/steps/step-questions.tsx
"use client";

import { useState } from "react";
import { useFormContext, useFieldArray } from "react-hook-form";
import {
  ChevronUp,
  ChevronDown,
  Lock,
  Pencil,
  Trash2,
  Plus,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemTitle,
} from "@/components/ui/item";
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
  // How many questions, from the first, people have already answered. They
  // stay as they are, and only optional ones may follow.
  lockedCount?: number;
}

export function StepQuestions({
  libraryItems,
  lockedCount = 0,
}: StepQuestionsProps) {
  const locked = lockedCount > 0;
  const form = useFormContext<CreateEventInput>();
  const { fields, append, remove, update, move } = useFieldArray({
    control: form.control,
    name: "questions",
  });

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
      {locked && (
        <Alert>
          <Lock className="size-4" />
          <AlertDescription>
            People have already answered these questions, so they can&apos;t be
            changed. You can still add optional ones.
          </AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-3 rounded-xl border px-4 py-3">
        <p className="text-sm font-medium">Questions</p>

        {fields.length === 0 && (
          <p className="text-muted-foreground text-xs">
            No questions added yet.
          </p>
        )}

        {fields.map((field, index) => (
          <Item
            key={field.id}
            variant="outline"
            size="sm"
            className="bg-card flex-nowrap items-start gap-2 rounded-xl px-3"
          >
            <ItemContent>
              <ItemTitle className="line-clamp-2">{field.label}</ItemTitle>
              <div className="flex items-center gap-1.5">
                <Badge variant="secondary" className="text-xs">
                  {TYPE_LABELS[field.type as QuestionType]}
                </Badge>
                {field.required && (
                  <Badge variant="outline" className="text-xs">
                    Required
                  </Badge>
                )}
              </div>
            </ItemContent>

            <ItemActions className="gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8"
                disabled={index <= lockedCount}
                onClick={() => move(index, index - 1)}
                aria-label="Move up"
              >
                <ChevronUp className="size-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8"
                disabled={index < lockedCount || index === fields.length - 1}
                onClick={() => move(index, index + 1)}
                aria-label="Move down"
              >
                <ChevronDown className="size-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8"
                disabled={index < lockedCount}
                onClick={() => openEdit(index)}
                aria-label="Edit question"
              >
                <Pencil className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-destructive hover:text-destructive size-8"
                disabled={index < lockedCount}
                onClick={() => remove(index)}
                aria-label="Delete question"
              >
                <Trash2 className="size-3.5" />
              </Button>
            </ItemActions>
          </Item>
        ))}

        <div className="flex flex-col gap-2">
          {readyMade.map((q) => (
            <Button
              key={q.label}
              type="button"
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => append({ ...q, order: fields.length })}
            >
              <Plus className="mr-1 size-4" />
              {q.label}
            </Button>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full"
            onClick={openAdd}
          >
            <Plus className="mr-1 size-4" />
            Add question
          </Button>
        </div>
      </div>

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
        optionalOnly={locked}
        onSave={handleSave}
      />
    </div>
  );
}
