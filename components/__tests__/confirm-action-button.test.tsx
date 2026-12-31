import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Trash2 } from "lucide-react";

const mockToastError = jest.fn();
jest.mock("sonner", () => ({
  toast: { error: (...args: unknown[]) => mockToastError(...args) },
}));

import { ConfirmActionButton } from "../confirm-action-button";

async function confirm(action: () => Promise<{ error: string } | void>) {
  render(
    <ConfirmActionButton
      icon={Trash2}
      label="Delete"
      title="Delete it?"
      description="For good."
      action={action}
    />
  );
  await userEvent.click(screen.getByRole("button", { name: "Delete" }));
  await userEvent.click(
    await screen.findByRole("button", { name: "Delete", hidden: false })
  );
}

beforeEach(() => jest.clearAllMocks());

it("closes and says why when the action is refused", async () => {
  await confirm(async () => ({ error: "No" }));

  await waitFor(() => expect(mockToastError).toHaveBeenCalledWith("No"));
  await waitFor(() =>
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
  );
});

it("stays open while the action leads elsewhere", async () => {
  const action = jest.fn(async () => {});
  await confirm(action);

  await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
  expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  expect(mockToastError).not.toHaveBeenCalled();
});
