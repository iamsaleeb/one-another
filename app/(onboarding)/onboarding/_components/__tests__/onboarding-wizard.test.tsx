import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { completeOnboardingAction } from "@/domains/profile/actions/onboarding";
import { OnboardingWizard } from "../onboarding-wizard";

const update = jest.fn();

jest.mock("next-auth/react", () => ({ useSession: () => ({ update }) }));
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock("@/domains/profile/actions/onboarding", () => ({
  completeOnboardingAction: jest.fn(),
}));
// Picking a file means an upload; a button stands in for both.
jest.mock("@/components/photo-upload-field", () => ({
  PhotoUploadField: ({
    value,
    onChange,
  }: {
    value?: string;
    onChange: (url: string) => void;
  }) => (
    <button
      type="button"
      onClick={() => onChange(value ? "/second.jpg" : "/first.jpg")}
    >
      Pick photo
    </button>
  ),
}));

test("the session gets what was saved, not what was edited during the save", async () => {
  let finishSave = () => {};
  jest.mocked(completeOnboardingAction).mockReturnValue(
    new Promise((resolve) => {
      finishSave = () => resolve({});
    })
  );
  const user = userEvent.setup();
  render(<OnboardingWizard />);
  const press = (name: string) =>
    user.click(screen.getByRole("button", { name }));
  const nameField = () => screen.getByRole("textbox", { name: "Full name" });

  await user.type(nameField(), "Nora Newcomer");
  await press("Continue");
  await press("Pick photo");
  await press("Continue");
  await press("Complete profile");

  // Back stays usable while the save is on its way.
  await press("Back");
  await press("Pick photo");
  await press("Back");
  await user.type(nameField(), " Unsaved");
  await act(async () => finishSave());

  expect(completeOnboardingAction).toHaveBeenCalledWith(
    expect.objectContaining({ name: "Nora Newcomer", image: "/first.jpg" })
  );
  expect(update).toHaveBeenCalledWith({
    onboardingCompleted: true,
    name: "Nora Newcomer",
    image: "/first.jpg",
  });
});
