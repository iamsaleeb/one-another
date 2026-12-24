import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ChoiceCard } from "@/components/choice-card";
import { Switch } from "@/components/ui/switch";

function Setting({ disabled }: { disabled?: boolean }) {
  const [on, setOn] = useState(false);
  return (
    <ChoiceCard
      id="reminders"
      title="Reminders"
      description="Sent the day before"
      disabled={disabled}
    >
      {(control) => (
        <Switch
          {...control}
          checked={on}
          onCheckedChange={setOn}
          disabled={disabled}
        />
      )}
    </ChoiceCard>
  );
}

describe("ChoiceCard", () => {
  it("names its control by the title and describes it by the rest", () => {
    render(<Setting />);
    const control = screen.getByRole("switch", { name: "Reminders" });
    expect(control).toHaveAccessibleDescription("Sent the day before");
  });

  it("toggles once wherever it is tapped", async () => {
    render(<Setting />);
    const control = screen.getByRole("switch");

    await userEvent.click(screen.getByText("Sent the day before"));
    expect(control).toBeChecked();
    await userEvent.click(control);
    expect(control).not.toBeChecked();
  });

  it("does nothing while disabled", async () => {
    render(<Setting disabled />);
    await userEvent.click(screen.getByText("Reminders"));
    expect(screen.getByRole("switch")).not.toBeChecked();
  });
});
