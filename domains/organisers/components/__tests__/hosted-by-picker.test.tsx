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

  it("is hidden when the user may host in only one way", () => {
    const onSettle = jest.fn();
    const { container } = render(
      <HostedByPicker
        target={{ ...big, hostsDirectly: false }}
        value={undefined}
        onChange={jest.fn()}
        onSettle={onSettle}
      />
    );
    expect(container).toBeEmptyDOMElement();
    // ...but the form still holds that one way.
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
    expect(screen.getByRole("combobox")).toHaveDisplayValue("Youth");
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
