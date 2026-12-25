import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HelpersTabs } from "../helpers-tabs";
import type { HelperRequest } from "../helper-summary-row";

const request = (over: Partial<HelperRequest>): HelperRequest => ({
  id: "r1",
  grantedRole: null,
  message: null,
  createdAt: new Date(),
  status: "PENDING",
  requester: { name: "Mary Girgis", image: null },
  ...over,
});

describe("HelpersTabs", () => {
  it("opens on the requests waiting, each a row that links to it", () => {
    render(
      <HelpersTabs
        pendingRequests={[request({ message: "Happy to cook" })]}
        resolvedRequests={[]}
        basePath="/events/e1/helpers"
      />
    );
    expect(screen.getByRole("tab", { name: "Requests 1" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByRole("link")).toHaveAttribute(
      "href",
      "/events/e1/helpers/r1"
    );
    expect(
      screen.getByText("Wants to help · Happy to cook")
    ).toBeInTheDocument();
  });

  it("splits what was decided into approved and history", async () => {
    render(
      <HelpersTabs
        pendingRequests={[]}
        resolvedRequests={[
          request({ id: "a", status: "APPROVED", grantedRole: "EVENT_EDITOR" }),
          request({ id: "d", status: "DENIED" }),
        ]}
        basePath="/events/e1/helpers"
      />
    );
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByText("Event Editor")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: "History" }));
    expect(screen.getByText("Denied")).toBeInTheDocument();
  });
});
