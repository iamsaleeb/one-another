import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { reviewRequestAction } from "@/domains/access-requests/actions/requests";
import { RequestDetailActions } from "../request-detail-actions";

const mockRouter = { push: jest.fn(), replace: jest.fn() };
jest.mock("next/navigation", () => ({ useRouter: () => mockRouter }));
jest.mock("@/domains/access-requests/actions/requests", () => ({
  reviewRequestAction: jest.fn(),
  revokeAccessAction: jest.fn(),
}));

async function deny() {
  render(
    <RequestDetailActions
      requestId="r1"
      resourceType="EVENT"
      status="PENDING"
      backHref="/events/e1/helpers"
    />
  );
  await userEvent.click(screen.getByRole("button", { name: "Deny" }));
  await userEvent.click(await screen.findByRole("button", { name: "Deny" }));
}

describe("RequestDetailActions", () => {
  beforeEach(() => jest.clearAllMocks());

  it("leaves for Helpers in place of the request, so back can't reopen it", async () => {
    jest.mocked(reviewRequestAction).mockResolvedValue({});
    await deny();
    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith("/events/e1/helpers", {
        transitionTypes: ["nav-back"],
      })
    );
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it("stays and says why when it fails", async () => {
    jest.mocked(reviewRequestAction).mockResolvedValue({ error: "Too late" });
    await deny();
    expect(await screen.findByText("Too late")).toBeInTheDocument();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });
});
