jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: jest.fn() }),
}));
jest.mock("@/domains/access-requests/actions/requests", () => ({
  cancelRequestAction: jest.fn(),
  submitRequestAction: jest.fn(),
}));

import { render, screen } from "@testing-library/react";
import { MyRequestView } from "../my-request-view";

const approved = {
  id: "r1",
  status: "APPROVED" as const,
  createdAt: new Date("2026-12-01"),
  reviewedAt: new Date("2026-12-02"),
  message: null,
};

function view(grantedRole: "EVENT_EDITOR" | null) {
  render(
    <MyRequestView
      resourceType="EVENT"
      resourceId="e1"
      resourceName="Youth Night"
      myRequest={{ ...approved, grantedRole }}
    />
  );
}

describe("MyRequestView", () => {
  it("names the role an approval gave, and what it lets them do", () => {
    view("EVENT_EDITOR");
    expect(screen.getByText("Approved as Event Editor")).toBeInTheDocument();
    expect(screen.getByText(/Edits the Event/)).toBeInTheDocument();
  });

  it("says access was given when the approval gave no new role", () => {
    view(null);
    expect(screen.getByText("You now have access")).toBeInTheDocument();
  });
});
