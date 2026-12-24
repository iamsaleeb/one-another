import { render } from "@testing-library/react";
import { Church } from "lucide-react";
import { CoverImage } from "@/components/cover-image";

const props = { icon: Church, sizes: "80px" };

describe("CoverImage", () => {
  it("shows the photo", () => {
    const { container } = render(
      <CoverImage {...props} src="https://utfs.io/f/photo.jpg" />
    );
    expect(container.querySelector("img")).toBeInTheDocument();
    expect(container.querySelector("svg")).not.toBeInTheDocument();
  });

  it("shows the icon without a photo", () => {
    const { container } = render(<CoverImage {...props} src={null} />);
    expect(container.querySelector("img")).not.toBeInTheDocument();
    expect(container.querySelector("svg")).toBeInTheDocument();
  });
});
