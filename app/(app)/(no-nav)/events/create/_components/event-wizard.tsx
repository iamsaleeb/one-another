"use client";

import { Card } from "@/components/ui/card";
import { useState, useEffect, useRef } from "react";
import { AutoHeight } from "@animate-ui/react/primitives/effects/auto-height";
import {
  FormProvider,
  useForm,
  useWatch,
  type Resolver,
} from "react-hook-form";
import { useEventAutoSave } from "./use-event-auto-save";
import { unstable_rethrow, useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { CloudUpload, CircleAlert } from "lucide-react";
import { Check } from "@/components/animate-ui/icons/check";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  createEventSchema,
  type CreateEventInput,
} from "@/domains/events/validations/event";
import {
  saveDraftAction,
  saveEventEditsAction,
} from "@/domains/events/actions/crud";
import { localInputsToUtcDate, utcIsoToLocalInputs } from "@/lib/datetime";
import { withInstants } from "./with-instants";
import { WizardProgress } from "./wizard-progress";
import { StepBasics } from "./steps/step-basics";
import { StepWhenWhere } from "./steps/step-when-where";
import { StepRegistration } from "./steps/step-registration";
import { StepReview } from "./steps/step-review";
import { StepQuestions } from "./steps/step-questions";
import type { LibraryItem } from "@/domains/events/questions/validations";
import { getCategory } from "@/domains/events/categories";
import { detailsDefaults } from "@/domains/events/categories/details";
import { getCategoryUi } from "@/domains/events/categories/ui";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { HostTarget, OrganiserRef } from "@/domains/roles/lib/host-target";

interface Church {
  id: string;
  name: string;
}

interface Series {
  id: string;
  name: string;
  churchId: string;
  churchName: string;
  organiser: OrganiserRef | null;
}

interface EventWizardProps {
  // Where the Event may be hosted, and by whom.
  churches: HostTarget[];
  series?: Series | null;
  fixedChurch?: Church | null;
  // A published Event keeps its Organiser.
  fixedOrganiser?: OrganiserRef | null;
  eventId?: string;
  defaultValues?: Partial<CreateEventInput>;
  libraryItems?: LibraryItem[];
  // Where a new Event starts, such as when created from an Organiser's page.
  initialHost?: { churchId: string; organiserId: string };
  // The questions someone has answered, and whether anyone has registered.
  answeredIds?: string[];
  hasAttendees?: boolean;
  // Whether the user may publish this draft; an Event Editor may not.
  canPublish?: boolean;
}

type StepKey =
  | "basics"
  | "whenWhere"
  | "registration"
  | "questions"
  | "categoryDetails"
  | "review";
interface WizardStep {
  label: string;
  key: StepKey;
  fields: Array<keyof CreateEventInput>;
}

export function EventWizard({
  churches,
  series,
  fixedChurch,
  fixedOrganiser,
  eventId,
  defaultValues,
  libraryItems,
  initialHost,
  answeredIds,
  hasAttendees,
  canPublish = true,
}: EventWizardProps) {
  const router = useRouter();
  const [stepIndex, setStepIndex] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  const { datetimeISO, endDatetimeISO, ...restDefaultValues } =
    defaultValues ?? {};
  const seedStart = datetimeISO ? utcIsoToLocalInputs(datetimeISO) : null;
  const seedEnd = endDatetimeISO ? utcIsoToLocalInputs(endDatetimeISO) : null;

  const form = useForm<CreateEventInput>({
    resolver: zodResolver(createEventSchema) as Resolver<CreateEventInput>,
    defaultValues: defaultValues
      ? {
          date: seedStart?.date ?? "",
          time: seedStart?.time ?? "",
          endDate: seedEnd?.date ?? "",
          endTime: seedEnd?.time ?? "",
          questions: [],
          ...restDefaultValues,
        }
      : {
          title: "",
          date: "",
          time: "",
          endDate: "",
          endTime: "",
          location: "",
          category: undefined,
          description: "",
          churchId: series?.churchId ?? initialHost?.churchId ?? "",
          organiserId: initialHost?.organiserId,
          seriesId: series?.id ?? undefined,
          requiresRegistration: false,
          capacity: undefined,
          price: undefined,
          isDraft: false,
          photoUrl: undefined,
          allowPartialDays: false,
          details: {},
          questions: [],
        },
  });

  // Editing an Event that is already published: it stays published and keeps
  // its Category, and its edits go live only when saved on the Review step.
  const published = defaultValues?.isDraft === false;

  const {
    setDraftId,
    settledDraftId,
    autoSaveStatus,
    autoSaveError,
    markPublished,
  } = useEventAutoSave({
    form,
    initialDraftId: eventId,
    enabled: !published,
    isBusy: isSaving || isPublishing,
  });
  const hasUnsavedEdits = form.formState.isDirty;
  const category = useWatch({ control: form.control, name: "category" });
  const requiresRegistration = useWatch({
    control: form.control,
    name: "requiresRegistration",
  });

  const CategoryFormStep = getCategoryUi(category)?.FormStep;
  // The edit page leaves out details it couldn't read; they stay as stored
  // and can't be edited here.
  const details = useWatch({ control: form.control, name: "details" });
  const detailsUnreadable = !!CategoryFormStep && details === undefined;

  // A draft that changes Category starts that Category's details afresh: the
  // old one's mean nothing to it (the server drops them too).
  const shownCategory = useRef(category);
  useEffect(() => {
    if (shownCategory.current === category) return;
    shownCategory.current = category;
    form.setValue("details", detailsDefaults(category), { shouldDirty: true });
  }, [category, form]);

  const activeSteps: WizardStep[] = [
    {
      label: "Basics",
      key: "basics",
      fields: [
        "title",
        "description",
        "category",
        "churchId",
        "organiserId",
        "photoUrl",
      ],
    },
    {
      label: "When & Where",
      key: "whenWhere",
      fields: ["date", "time", "endDate", "endTime", "location"],
    },
    {
      label: "Registration",
      key: "registration",
      fields: ["price", "requiresRegistration", "capacity", "allowPartialDays"],
    },
    ...(requiresRegistration
      ? [
          {
            label: "Questions",
            key: "questions" as StepKey,
            fields: ["questions"] as Array<keyof CreateEventInput>,
          },
        ]
      : []),
    // A Category with details of its own gets a step for them.
    ...(CategoryFormStep
      ? [
          {
            label: `${getCategory(category)?.label} Details`,
            key: "categoryDetails" as StepKey,
            fields: ["details"] as Array<keyof CreateEventInput>,
          },
        ]
      : []),
    { label: "Review", key: "review", fields: [] },
  ];

  // Clamp to the last step when steps are removed (e.g. requiresRegistration toggled off)
  const currentStep = Math.min(stepIndex, activeSteps.length - 1);

  const buildData = () => withInstants(form.getValues());

  // Validate the current step's fields then advance — auto-save persists a
  // draft in the background
  const handleNext = async () => {
    const step = activeSteps[currentStep];
    if (!step) return;
    const valid = await form.trigger(step.fields);
    if (!valid) return;
    // Only an Event still to come can be published, so catch a past date here
    // rather than at the last step.
    if (step.key === "whenWhere") {
      const { date, time, endDate, endTime } = form.getValues();
      const start = localInputsToUtcDate(date, time);
      if (start <= new Date()) {
        form.setError("date", { message: "Date must be in the future" });
        return;
      }
      if (localInputsToUtcDate(endDate, endTime) <= start) {
        form.setError("endDate", { message: "End must be after the start" });
        return;
      }
    }
    setStepIndex(currentStep + 1);
  };

  const handleBack = () => setStepIndex(Math.max(0, currentStep - 1));

  // The request never got an answer. What was entered stays, to save again.
  const handleUnreached = (error: unknown) => {
    // A redirect, such as to sign in, also arrives as an error.
    unstable_rethrow(error);
    toast.error("Check your connection and try again.");
  };

  const handleSaveDraft = async () => {
    setIsSaving(true);
    try {
      const result = await saveDraftAction(await settledDraftId(), {
        ...buildData(),
        isDraft: true,
      });
      if (!("eventId" in result)) {
        toast.error(
          "error" in result
            ? result.error
            : "Please check your entries and try again."
        );
        return;
      }
      setDraftId(result.eventId);
      form.setValue("isDraft", true, { shouldDirty: false });
      toast.success("Draft saved");
    } catch (error) {
      handleUnreached(error);
    } finally {
      setIsSaving(false);
    }
  };

  const handlePublish = async () => {
    setIsPublishing(true);
    try {
      let id = await settledDraftId();
      if (!id) {
        // Edge case: user reaches publish before auto-save has fired
        const draft = await saveDraftAction(undefined, {
          ...buildData(),
          isDraft: true,
        });
        if (!("eventId" in draft)) {
          toast.error(
            "error" in draft ? draft.error : "Failed to save. Please try again."
          );
          return;
        }
        id = draft.eventId;
        setDraftId(id);
        form.setValue("isDraft", true, { shouldDirty: false });
      }
      const result = await saveEventEditsAction(id, {
        ...buildData(),
        isDraft: false,
      });
      if (result && "error" in result) {
        toast.error(result.error);
        return;
      }
      if (result && "fieldErrors" in result) {
        toast.error(
          Object.values(result.fieldErrors ?? {}).flat()[0] ??
            "Please review all fields before publishing."
        );
        return;
      }
      markPublished();
      toast.success(published ? "Changes saved" : "Event published!");
      // Saving a published Event returns to it; publishing opens it.
      router.push(
        `/events/${id}`,
        published ? { transitionTypes: ["nav-back"] } : undefined
      );
    } catch (error) {
      handleUnreached(error);
    } finally {
      setIsPublishing(false);
    }
  };

  const currentStepKey = activeSteps[currentStep]?.key;
  const isReviewStep = currentStepKey === "review";

  const renderStep = () => {
    switch (currentStepKey) {
      case "basics":
        return (
          <StepBasics
            churches={churches}
            series={series}
            fixedChurch={fixedChurch}
            fixedOrganiser={fixedOrganiser}
            categoryLocked={published}
          />
        );
      case "whenWhere":
        return <StepWhenWhere />;
      case "registration":
        return <StepRegistration />;
      case "questions":
        return (
          <StepQuestions
            libraryItems={libraryItems ?? []}
            answeredIds={answeredIds}
            hasAttendees={hasAttendees}
          />
        );
      case "categoryDetails":
        if (detailsUnreadable)
          return (
            <Alert>
              <AlertDescription>
                These details couldn&apos;t be loaded, so they can&apos;t be
                edited. They are kept as they are when you save.
              </AlertDescription>
            </Alert>
          );
        return CategoryFormStep ? <CategoryFormStep /> : null;
      case "review":
        return (
          <StepReview
            onPublish={handlePublish}
            onSaveDraft={handleSaveDraft}
            onBack={handleBack}
            isPublishing={isPublishing}
            isSaving={isSaving}
            published={published}
            canPublish={canPublish}
            churches={churches}
            detailsUnreadable={detailsUnreadable}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <WizardProgress
        currentStep={currentStep + 1}
        totalSteps={activeSteps.length}
        stepLabel={activeSteps[currentStep]?.label ?? ""}
      />

      <div className="flex flex-col items-center gap-1">
        {published ? (
          hasUnsavedEdits && (
            <>
              <Badge
                variant="warning"
                className="border-warning/20 gap-1.5 px-3 py-1 [&>svg]:size-3.5"
              >
                <CircleAlert />
                Unsaved changes
              </Badge>
              <p className="text-muted-foreground text-center text-xs">
                Tap Save Changes on the Review step to update the event
              </p>
            </>
          )
        ) : (
          <>
            <Badge
              variant={
                autoSaveStatus === "saved"
                  ? "success"
                  : autoSaveStatus === "error"
                    ? "warning"
                    : "outline"
              }
              className={cn(
                "gap-1.5 px-3 py-1 transition-colors duration-300 [&>svg]:size-3.5",
                autoSaveStatus === "saved"
                  ? "border-success/20"
                  : autoSaveStatus === "error"
                    ? "border-warning/20"
                    : "bg-muted/50 text-muted-foreground"
              )}
            >
              {autoSaveStatus === "saved" ? (
                <Check animate />
              ) : autoSaveStatus === "saving" ? (
                <Spinner />
              ) : autoSaveStatus === "error" ? (
                <CircleAlert />
              ) : (
                <CloudUpload />
              )}
              {autoSaveStatus === "saving"
                ? "Saving..."
                : autoSaveStatus === "saved"
                  ? "Progress saved"
                  : autoSaveStatus === "error"
                    ? "Couldn't save progress"
                    : "Auto-saving progress"}
            </Badge>
            {autoSaveStatus === "error" && autoSaveError && (
              <p className="text-muted-foreground text-center text-xs">
                {autoSaveError}
              </p>
            )}
          </>
        )}
      </div>

      <Card size="flush">
        <AutoHeight deps={[currentStep]}>
          <FormProvider {...form}>
            <form className="flex flex-col gap-5 p-5">
              {renderStep()}

              {!isReviewStep && (
                <div className="flex gap-2 pt-2">
                  {currentStep > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleBack}
                      className="flex-1"
                    >
                      Back
                    </Button>
                  )}
                  <Button type="button" onClick={handleNext} className="flex-1">
                    Next
                  </Button>
                </div>
              )}
            </form>
          </FormProvider>
        </AutoHeight>
      </Card>
    </div>
  );
}
