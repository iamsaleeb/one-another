import type { ComponentType } from "react";
import type { CategoryById, CategoryIdWithDetails } from "./index";
import type { DetailsOf } from "./define";
import { CampFormStep } from "./camp/form-step";
import { CampReviewSummary } from "./camp/review-summary";
import { CampDetailsSection } from "./camp/details-section";
import { CarolsFormStep } from "./christmas-carols/form-step";
import { CarolsReviewSummary } from "./christmas-carols/review-summary";
import { CarolsDetailsSection } from "./christmas-carols/details-section";

// Each Category's own UI, for the Category details its definition declares.
// Kept apart from the definitions so server code never imports React, and
// free of "use client" so a server page can read the map: each component file
// says where it runs.
export interface CategoryUi<Details = Record<string, unknown>> {
  // The wizard step that edits the details, working on the Event form.
  FormStep: ComponentType;
  // Their summary on the wizard's Review step, read from the Event form.
  ReviewSummary: ComponentType;
  // Their section on the Event page, given the parsed details.
  DetailsSection: ComponentType<{ details: Details }>;
}

// One entry for exactly the Categories with details: a Category given details
// without UI, or UI without details, fails the type check.
const CATEGORY_UI: {
  [Id in CategoryIdWithDetails]: CategoryUi<DetailsOf<CategoryById<Id>>>;
} = {
  CAMP: {
    FormStep: CampFormStep,
    ReviewSummary: CampReviewSummary,
    DetailsSection: CampDetailsSection,
  },
  CHRISTMAS_CAROLS: {
    FormStep: CarolsFormStep,
    ReviewSummary: CarolsReviewSummary,
    DetailsSection: CarolsDetailsSection,
  },
};

// A Category's UI for its details; none for a Category without details. Its
// DetailsSection must be given details read for the same Category (see
// readDetails), which is what makes widening its props here safe.
export function getCategoryUi(
  categoryId: string | null | undefined
): CategoryUi | undefined {
  if (!categoryId || !Object.hasOwn(CATEGORY_UI, categoryId)) return undefined;
  return CATEGORY_UI[
    categoryId as CategoryIdWithDetails
  ] as unknown as CategoryUi;
}
