import { render, screen } from "@testing-library/react";
import { RemovedNotice } from "../removed-notice";

const TITLE = "This has been removed by 1Another.";

describe("RemovedNotice", () => {
  it("says why it was removed", () => {
    render(<RemovedNotice reason="Not a real event" />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      `${TITLE}Not a real event`
    );
  });

  it("says only that it was, without a reason", () => {
    render(<RemovedNotice reason={null} />);
    expect(screen.getByRole("alert").textContent).toBe(TITLE);
  });
});
