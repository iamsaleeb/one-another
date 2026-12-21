import { useState } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  chooseAddressAction,
  suggestAddressesAction,
} from "../../actions/addresses";
import type { AddressChoice } from "../../lib/place";
import { AddressPicker } from "../address-picker";

jest.mock("../../actions/addresses", () => ({
  chooseAddressAction: jest.fn(),
  suggestAddressesAction: jest.fn(),
}));

const suggest = suggestAddressesAction as jest.Mock;
const choose = chooseAddressAction as jest.Mock;
const suggestion = {
  placeId: "p1",
  main: "483 George St",
  secondary: "Sydney",
};
const address = { id: "a1", label: "483 George St, Sydney" };

// cmdk keeps the highlighted item in view, which jsdom can't do.
Element.prototype.scrollIntoView = jest.fn();

function Form() {
  const [value, setValue] = useState<AddressChoice | null>(null);
  return <AddressPicker value={value} onChange={setValue} />;
}

async function openAndType(text: string) {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  render(<Form />);
  await user.click(screen.getByRole("combobox"));
  await user.type(screen.getByPlaceholderText("Start typing an address"), text);
  await act(() => jest.advanceTimersByTimeAsync(500));
  return user;
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  suggest.mockResolvedValue({ suggestions: [suggestion] });
  choose.mockResolvedValue({ address });
});
afterEach(() => jest.useRealTimers());

it("searches once typing pauses, and fills in the one chosen", async () => {
  const user = await openAndType("483 geo");
  expect(suggest).toHaveBeenCalledTimes(1);
  expect(suggest.mock.calls[0][0].text).toBe("483 geo");
  expect(screen.getByText("Google Maps")).toBeInTheDocument();

  await user.click(screen.getByText("483 George St"));
  expect(choose).toHaveBeenCalledWith({
    placeId: "p1",
    // The same session, which is how Google counts them as one search.
    session: suggest.mock.calls[0][0].session,
  });
  expect(await screen.findByText(address.label)).toBeInTheDocument();
  // The list has closed, once its exit has played on real time.
  jest.useRealTimers();
  await waitFor(() =>
    expect(
      screen.queryByPlaceholderText("Start typing an address")
    ).not.toBeInTheDocument()
  );
});

it("ignores a choice given up on by closing the list", async () => {
  let answer = (_: unknown) => {};
  choose.mockReturnValue(new Promise((resolve) => (answer = resolve)));
  const user = await openAndType("483 geo");
  await user.click(screen.getByText("483 George St"));
  await user.keyboard("{Escape}");
  await act(async () => answer({ address }));
  expect(screen.queryByText(address.label)).not.toBeInTheDocument();
});

it("doesn't search for two letters", async () => {
  await openAndType("48");
  expect(suggest).not.toHaveBeenCalled();
  expect(screen.getByText("Type at least 3 letters")).toBeInTheDocument();
});

it("shows why a search or a choice failed, and changes nothing", async () => {
  choose.mockResolvedValue({ error: "Choose a street address" });
  const user = await openAndType("sydney");
  await user.keyboard("{Enter}");
  expect(
    await screen.findByText("Choose a street address")
  ).toBeInTheDocument();

  // The box still has the focus, so typing carries on.
  suggest.mockResolvedValue({ error: "Limit reached" });
  await user.keyboard("x");
  await act(() => jest.advanceTimersByTimeAsync(500));
  expect(screen.getByText("Limit reached")).toBeInTheDocument();
});
