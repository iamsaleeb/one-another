import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormProvider, useForm } from "react-hook-form";
import type { CreateEventInput } from "@/domains/events/validations/event";
import { StepQuestions } from "../steps/step-questions";

// Its drawer is covered elsewhere and needs layout APIs jsdom lacks.
jest.mock("../steps/question-drawer", () => ({ QuestionDrawer: () => null }));

const allergies = {
  id: "q1",
  type: "SHORT_TEXT" as const,
  label: "Allergies",
  options: [],
  required: true,
  order: 0,
};

function Step({ answeredIds }: { answeredIds?: string[] }) {
  const form = useForm<CreateEventInput>({
    defaultValues: { questions: [allergies] },
  });
  return (
    <FormProvider {...form}>
      <StepQuestions
        libraryItems={[]}
        answeredIds={answeredIds}
        hasAttendees={answeredIds !== undefined}
      />
    </FormProvider>
  );
}

const button = (name: RegExp) => screen.getAllByRole("button", { name });

describe("StepQuestions", () => {
  it("adds a ready-made question in one tap, once", async () => {
    render(<Step />);

    await userEvent.click(screen.getByRole("button", { name: "Phone number" }));

    expect(button(/^Edit question/)).toHaveLength(2);
    expect(
      screen.queryByRole("button", { name: "Phone number" })
    ).not.toBeInTheDocument();
  });

  it("keeps answered questions as they are, but lets the others change", async () => {
    render(<Step answeredIds={["q1"]} />);

    await userEvent.click(
      screen.getByRole("button", { name: "Dietary / accessibility needs" })
    );

    const [answered, added] = button(/^Remove question/);
    expect(answered).toBeDisabled();
    expect(added).toBeEnabled();
    expect(button(/^Edit question/)[0]).toBeDisabled();
    expect(button(/^Edit question/)[1]).toBeEnabled();
  });

  it("lets an unanswered question go once people have registered", async () => {
    render(<Step answeredIds={[]} />);

    expect(screen.getByRole("alert")).toHaveTextContent(/already registered/);
    await userEvent.click(button(/^Remove question/)[0]!);

    expect(screen.getByText("No questions added yet.")).toBeInTheDocument();
  });
});
