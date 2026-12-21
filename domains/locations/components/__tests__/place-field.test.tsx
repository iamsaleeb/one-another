import { useEffect } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormProvider, useForm } from "react-hook-form";
import { PlaceField } from "../place-field";

// The picker itself is tested on its own: here it just hands back a choice.
jest.mock("../address-picker", () => ({
  AddressPicker: ({ onChange }: { onChange: (c: unknown) => void }) => (
    <button
      type="button"
      onClick={() => onChange({ id: "a1", label: "483 George St, Sydney" })}
    >
      Choose
    </button>
  ),
}));

function Form() {
  const form = useForm({
    defaultValues: { atChurch: false, address: null, location: "" },
  });
  useEffect(() => {
    form.setError("address", { message: "Choose an address from the list" });
  }, [form]);
  return (
    <FormProvider {...form}>
      <PlaceField churchAddress={null} />
    </FormProvider>
  );
}

it("drops the missing address error once one is chosen", async () => {
  const user = userEvent.setup();
  render(<Form />);
  expect(
    await screen.findByText("Choose an address from the list")
  ).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Choose" }));
  expect(
    screen.queryByText("Choose an address from the list")
  ).not.toBeInTheDocument();
});
