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
  TYPE_LABELS,
  type QuestionType,
  type QuestionInput,
  type LibraryItem,
} from "@/domains/events/questions/validations";
import type { CreateEventInput } from "@/domains/events/validations/event";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface StepQuestionsProps {
  libraryItems: LibraryItem[];
  locked?: boolean;
}

export function StepQuestions({ libraryItems, locked }: StepQuestionsProps) {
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

  return (
    <div className="flex flex-col gap-5">
      {locked && (
        <Alert>
          <Lock className="size-4" />
          <AlertDescription>
            Questions are locked because attendees have already submitted
            responses. To change questions, you must first remove all responses.
          </AlertDescription>
        </Alert>
      )}

      <Card variant="outline" size="sm">
        <CardHeader>
          <CardTitle>Custom Questions</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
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
              <ItemContent className="min-w-0">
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

              <ItemActions>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={locked || index === 0}
                  onClick={() => move(index, index - 1)}
                  aria-label="Move up"
                >
                  <ChevronUp className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={locked || index === fields.length - 1}
                  onClick={() => move(index, index + 1)}
                  aria-label="Move down"
                >
                  <ChevronDown className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={locked}
                  onClick={() => openEdit(index)}
                  aria-label="Edit question"
                >
                  <Pencil className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="text-destructive hover:text-destructive"
                  disabled={locked}
                  onClick={() => remove(index)}
                  aria-label="Delete question"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </ItemActions>
            </Item>
          ))}

          {!locked && (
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
          )}
        </CardContent>
      </Card>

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
        onSave={handleSave}
      />
    </div>
  );
}
