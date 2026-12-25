import { render, screen } from "@testing-library/react";
import { SectionLabel } from "@/components/section-label";

describe("SectionLabel", () => {
  it("renders its text", () => {
    render(<SectionLabel>Event</SectionLabel>);
    expect(screen.getByText("Event")).toHaveTextContent(/^Event$/);
  });
});
