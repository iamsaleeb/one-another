import { fireEvent, render, screen } from "@testing-library/react";
import { ChurchSelect } from "../church-select";

const churches = [
  { id: "c1", name: "St Mary's" },
  { id: "c2", name: "Hope Church" },
];

it("asks for a church until one is chosen", () => {
  render(
    <ChurchSelect
      id="church"
      churches={churches}
      value={undefined}
      onChange={jest.fn()}
    />
  );
  expect(screen.getByRole("combobox")).toHaveDisplayValue("Select a church");
});

it("hands over the chosen church's id", () => {
  const onChange = jest.fn();
  render(
    <ChurchSelect
      id="church"
      churches={churches}
      value="c1"
      onChange={onChange}
    />
  );
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "c2" } });
  expect(onChange).toHaveBeenCalledWith("c2");
});
