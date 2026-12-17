import { render, screen } from "@testing-library/react";
import {
  ArticleSkeleton,
  FormCardSkeleton,
  HelperRequestSkeleton,
  HelpersListSkeleton,
  ItemListSkeleton,
} from "@/components/route-skeletons";

jest.mock("@/components/page-header", () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

function skeletons(container: HTMLElement) {
  return container.querySelectorAll('[data-slot="skeleton"]');
}

describe("route skeletons", () => {
  it("HelpersListSkeleton draws a row per helper", () => {
    const { container } = render(<HelpersListSkeleton />);
    expect(skeletons(container).length).toBeGreaterThan(4);
  });

  it("HelperRequestSkeleton draws the request", () => {
    const { container } = render(<HelperRequestSkeleton />);
    expect(skeletons(container).length).toBeGreaterThan(0);
  });

  it("FormCardSkeleton shows the real title and one row per field", () => {
    const { container } = render(
      <FormCardSkeleton title="Edit Organiser" fields={3} />
    );
    expect(screen.getByText("Edit Organiser")).toBeInTheDocument();
    // A label and an input per field, plus the submit button.
    expect(skeletons(container)).toHaveLength(3 * 2 + 1);
  });

  it("ArticleSkeleton draws paragraphs", () => {
    const { container } = render(<ArticleSkeleton />);
    expect(skeletons(container).length).toBeGreaterThan(4);
  });

  it.each([
    ["none", 2],
    ["icon", 3],
    ["avatar", 3],
  ] as const)("ItemListSkeleton draws rows with %s media", (media, perRow) => {
    const { container } = render(<ItemListSkeleton rows={2} media={media} />);
    expect(container.querySelectorAll('[data-slot="item"]')).toHaveLength(2);
    expect(skeletons(container)).toHaveLength(2 * perRow);
  });
});
