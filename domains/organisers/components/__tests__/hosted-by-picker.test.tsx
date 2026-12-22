import { render, screen } from "@testing-library/react";
import { HostedByPicker } from "../hosted-by-picker";
import type { HostTarget } from "@/domains/roles/lib/host-target";

const big: HostTarget = {
  id: "c1",
  name: "St. Mary",
  hostsDirectly: true,
  organisers: [{ id: "o1", name: "Youth", mine: false }],
};

describe("HostedByPicker", () => {
  it("is hidden for a Church with no Organisers", () => {
    const { container } = render(
      <HostedByPicker
        target={{ ...big, organisers: [] }}
        value={null}
        onChange={jest.fn()}
        onSettle={jest.fn()}
      />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("is hidden when the user may host only as the Church", () => {
    const { container } = render(
      <HostedByPicker
        target={{ ...big, organisers: [] }}
        value={undefined}
        onChange={jest.fn()}
        onSettle={jest.fn()}
      />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("shows a sole Organiser, locked, and holds it", () => {
    const onSettle = jest.fn();
    render(
      <HostedByPicker
        target={{ ...big, hostsDirectly: false }}
        value={undefined}
        onChange={jest.fn()}
        onSettle={onSettle}
      />
    );
    const select = screen.getByRole("combobox");
    expect(select).toHaveTextContent("Youth");
    expect(select).toBeDisabled();
    expect(onSettle).toHaveBeenCalledWith("o1");
  });

  it("shows the current choice when there is one to make", () => {
    render(
      <HostedByPicker
        target={big}
        value="o1"
        onChange={jest.fn()}
        onSettle={jest.fn()}
      />
    );
    expect(screen.getByRole("combobox")).toHaveTextContent("Youth");
  });

  it("leaves a choice still on offer alone", () => {
    const onSettle = jest.fn();
    render(
      <HostedByPicker
        target={big}
        value={null}
        onChange={jest.fn()}
        onSettle={onSettle}
      />
    );
    expect(onSettle).not.toHaveBeenCalled();
  });
});
