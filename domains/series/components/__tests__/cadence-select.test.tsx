import { fireEvent, render, screen } from "@testing-library/react";
import { CadenceSelect } from "../cadence-select";

it("asks how often until a cadence is chosen", () => {
  render(<CadenceSelect id="cadence" value={undefined} onChange={jest.fn()} />);
  expect(screen.getByRole("combobox")).toHaveDisplayValue(
    "How often does this series run?"
  );
});

it("hands over the chosen cadence", () => {
  const onChange = jest.fn();
  render(<CadenceSelect id="cadence" value="WEEKLY" onChange={onChange} />);
  fireEvent.change(screen.getByRole("combobox"), {
    target: { value: "MONTHLY" },
  });
  expect(onChange).toHaveBeenCalledWith("MONTHLY");
});
