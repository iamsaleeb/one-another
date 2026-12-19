import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormProvider, useForm } from "react-hook-form";
import type { CreateEventInput } from "@/domains/events/validations/event";
import { StepQuestions } from "../steps/step-questions";

// Its drawer is covered elsewhere and needs layout APIs jsdom lacks.
jest.mock("../steps/question-drawer", () => ({ QuestionDrawer: () => null }));

const allergies = {
  type: "SHORT_TEXT" as const,
  label: "Allergies",
  options: [],
  required: true,
  order: 0,
};

function Step({ lockedCount }: { lockedCount?: number }) {
  const form = useForm<CreateEventInput>({
    defaultValues: { questions: [allergies] },
  });
  return (
    <FormProvider {...form}>
      <StepQuestions libraryItems={[]} lockedCount={lockedCount} />
    </FormProvider>
  );
}

const button = (name: string) => screen.getAllByRole("button", { name });

describe("StepQuestions", () => {
  it("adds a ready-made question in one tap, once", async () => {
    render(<Step />);

    await userEvent.click(screen.getByRole("button", { name: "Phone number" }));

    expect(button("Edit question")).toHaveLength(2);
    expect(
      screen.queryByRole("button", { name: "Phone number" })
    ).not.toBeInTheDocument();
  });

  it("keeps answered questions as they are, but lets new ones change", async () => {
    render(<Step lockedCount={1} />);

    await userEvent.click(
      screen.getByRole("button", { name: "Dietary / accessibility needs" })
    );

    const [answered, added] = button("Delete question");
    expect(answered).toBeDisabled();
    expect(added).toBeEnabled();
    expect(button("Edit question")[0]).toBeDisabled();
    // A new one can't move above an answered one, nor an answered one down.
    expect(button("Move up")[1]).toBeDisabled();
    expect(button("Move down")[0]).toBeDisabled();
  });
});
