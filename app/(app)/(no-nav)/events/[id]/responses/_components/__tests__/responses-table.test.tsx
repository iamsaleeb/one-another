import { render, screen } from "@testing-library/react";
import { ResponsesTable } from "../responses-table";

function show(answer: string | null) {
  render(
    <ResponsesTable
      questions={[{ id: "q1", label: "Lift?", type: "YES_NO" }]}
      attendees={[
        {
          id: "a1",
          user: { id: "u1", name: "Mary", email: "mary@example.com" },
          responses: [{ questionId: "q1", answer, fileUrl: null }],
        },
      ]}
      eventTitle="Camp"
    />
  );
}

describe("ResponsesTable", () => {
  it.each([
    ["true", "Yes"],
    ["false", "No"],
  ])("shows a yes/no answer of %s as %s", (answer, text) => {
    show(answer);
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it("shows a blank yes/no answer as blank, not No", () => {
    show(null);
    expect(screen.queryByText("No")).not.toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
  });
});
