import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ListItemControls } from "../list-item-controls";

const button = (name: string) => screen.getByRole("button", { name });

describe("ListItemControls", () => {
  it("moves the item one place either way", async () => {
    const onMove = jest.fn();
    render(
      <ListItemControls
        name="stop 2"
        index={1}
        count={3}
        onMove={onMove}
        onRemove={jest.fn()}
      />
    );
    await userEvent.click(button("Move stop 2 up"));
    await userEvent.click(button("Move stop 2 down"));
    expect(onMove.mock.calls).toEqual([[0], [2]]);
  });

  it("can't move the only item, or change a locked one", () => {
    render(
      <ListItemControls
        name="question 1"
        index={0}
        count={1}
        onMove={jest.fn()}
        onEdit={jest.fn()}
        onRemove={jest.fn()}
        locked
      />
    );
    for (const control of screen.getAllByRole("button")) {
      expect(control).toBeDisabled();
    }
  });
});
