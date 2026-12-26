import { render, screen, within } from "@testing-library/react";
import { ServiceDays, ServiceList } from "../service-days";

const line = (
  id: string,
  detail: string,
  time: string,
  notOn: string[] = []
) => ({
  id,
  detail,
  time,
  notOn,
});

describe("ServiceDays", () => {
  it("lists a service held several times a day under one name", () => {
    render(
      <ServiceDays
        days={[
          {
            key: "2027-04-30",
            label: "Good Friday · Fri 30 Apr",
            groups: [
              {
                key: "g",
                label: "Good Friday Prayers",
                lines: [
                  line("1", "Arabic", "8:00 am – 6:00 pm"),
                  line("2", "English", "8:00 am – 5:00 pm"),
                  line("3", "Kids · English", "10:00 am – 12:00 pm"),
                ],
              },
            ],
          },
        ]}
      />
    );
    expect(screen.getByText("Good Friday · Fri 30 Apr")).toBeInTheDocument();
    const row = screen.getByRole("listitem");
    expect(within(row).getAllByText("Good Friday Prayers")).toHaveLength(1);
    expect(row).toHaveTextContent("Arabic8:00 am – 6:00 pm");
    expect(row).toHaveTextContent("English8:00 am – 5:00 pm");
    expect(row).toHaveTextContent("Kids · English10:00 am – 12:00 pm");
  });
});

describe("ServiceList", () => {
  it("shows a service's date, and the dates it is not on", () => {
    render(
      <ServiceList
        groups={[
          {
            key: "a",
            label: "Nativity Liturgy",
            when: "Wed 6 Jan",
            lines: [line("1", "", "8:00 pm – 12:00 am")],
          },
          {
            key: "b",
            label: "Vespers",
            lines: [
              line("2", "English", "6:00 – 7:00 pm", [
                "Sat 2 Jan",
                "Sat 9 Jan",
              ]),
            ],
          },
        ]}
      />
    );
    const [nativity, vespers] = screen.getAllByRole("listitem");
    expect(nativity).toHaveTextContent(
      "Nativity Liturgy8:00 pm – 12:00 amWed 6 Jan"
    );
    expect(vespers).toHaveTextContent("English");
    expect(vespers).toHaveTextContent("Not on Sat 2 Jan, Sat 9 Jan");
  });
});
