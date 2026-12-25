import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm, useWatch } from "react-hook-form";
import type { Question } from "@/domains/events/questions/validations";
import type { RegistrationFormValues } from "@/domains/events/validations/event";
import { QuestionsForm } from "../questions-form";

jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null }) }));
jest.mock("@vercel/blob/client", () => ({ upload: jest.fn() }));

const question = (over: Partial<Question>): Question =>
  ({
    id: "q1",
    type: "YES_NO",
    label: "Do you need a lift?",
    required: false,
    options: [],
    ...over,
  }) as Question;

function Form({ question: q }: { question: Question }) {
  const form = useForm<RegistrationFormValues>();
  const answer = useWatch({
    control: form.control,
    name: `responses.${q.id}.answer`,
  });
  return (
    <>
      <QuestionsForm questions={[q]} control={form.control} />
      <output>{answer ?? "none"}</output>
    </>
  );
}

describe("QuestionsForm", () => {
  it("takes No to a yes/no question as readily as Yes", async () => {
    render(<Form question={question({})} />);
    expect(
      screen.getByRole("radiogroup", { name: "Do you need a lift?" })
    ).toBeInTheDocument();
    // Neither until the user says so.
    expect(screen.getByRole("radio", { name: "Yes" })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "No" })).not.toBeChecked();

    await userEvent.click(screen.getByRole("radio", { name: "No" }));
    expect(screen.getByRole("status")).toHaveTextContent("false");
    await userEvent.click(screen.getByRole("radio", { name: "Yes" }));
    expect(screen.getByRole("status")).toHaveTextContent("true");
  });

  it("keeps the option picked in a multiple choice question", async () => {
    render(
      <Form
        question={question({
          type: "MULTIPLE_CHOICE",
          options: ["Small", "Large"],
        })}
      />
    );
    await userEvent.click(screen.getByRole("radio", { name: "Large" }));
    expect(screen.getByRole("status")).toHaveTextContent("Large");
  });
});
