import { render, screen } from "@testing-library/react";
import { SectionLabel } from "@/components/section-label";

describe("SectionLabel", () => {
  it("renders its text as is by default", () => {
    render(<SectionLabel>Event</SectionLabel>);
    expect(screen.getByText("Event")).toHaveTextContent(/^Event$/);
  });

  it("frames the text in the framed variant", () => {
    render(<SectionLabel variant="framed">Schedule</SectionLabel>);
    expect(screen.getByText(/Schedule/)).toHaveTextContent("| Schedule |");
  });
});
