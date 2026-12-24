import { render, screen } from "@testing-library/react";
import { Bell } from "lucide-react";
import { LinkRow } from "@/components/link-row";
import { ListCard } from "@/components/list-card";

describe("ListCard and LinkRow", () => {
  it("lists rows that link to their screens, under a label", () => {
    render(
      <ListCard title="Settings" note="Version 1">
        <LinkRow
          href="/a"
          icon={<Bell />}
          title="Alerts"
          description="What to send"
          badge={3}
        />
        <LinkRow href="/b" title="Delete" destructive />
      </ListCard>
    );
    expect(screen.getByText("Settings")).toBeInTheDocument();
    expect(screen.getByText("Version 1")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    const [first, second] = screen.getAllByRole("link");
    expect(first).toHaveAttribute("href", "/a");
    expect(first).toHaveTextContent("AlertsWhat to send3");
    expect(second).toHaveClass("text-destructive");
  });
});
