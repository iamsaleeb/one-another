import { ListCard } from "@/components/list-card";
import { Item, ItemContent, ItemTitle } from "@/components/ui/item";
import type { ServiceDayView, ServiceGroup, ServiceLine } from "../schedule";

function Line({ title, line }: { title: React.ReactNode; line: ServiceLine }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <div className="min-w-0">{title}</div>
      <span className="text-primary shrink-0 font-semibold">{line.time}</span>
    </div>
  );
}

function NotOn({ dates }: { dates: string[] }) {
  if (dates.length === 0) return null;
  return (
    <p className="text-warning text-xs font-medium">
      Not on {dates.join(", ")}
    </p>
  );
}

// One service. Held once, it is a single line; held several times that day,
// as a large Church does in Arabic, English and for Kids, a line for each.
function ServiceRow({ group }: { group: ServiceGroup }) {
  const { label, when, lines } = group;
  const single = lines.length === 1 ? lines[0] : null;
  const under = [when, single?.detail].filter(Boolean).join(" · ");

  return (
    <Item size="sm" role="listitem">
      <ItemContent>
        {single ? (
          <Line title={<ItemTitle>{label}</ItemTitle>} line={single} />
        ) : (
          <ItemTitle>{label}</ItemTitle>
        )}
        {under && <p className="text-muted-foreground text-sm">{under}</p>}
        {single ? (
          <NotOn dates={single.notOn} />
        ) : (
          lines.map((line) => (
            <div key={line.id}>
              <Line
                title={
                  <span className="text-muted-foreground">{line.detail}</span>
                }
                line={line}
              />
              <NotOn dates={line.notOn} />
            </div>
          ))
        )}
      </ItemContent>
    </Item>
  );
}

// Services in one card, such as those coming up.
export function ServiceList({
  title,
  groups,
}: {
  title?: string;
  groups: ServiceGroup[];
}) {
  return (
    <ListCard title={title}>
      {groups.map((group) => (
        <ServiceRow key={group.key} group={group} />
      ))}
    </ListCard>
  );
}

// Services by day, a card for each.
export function ServiceDays({ days }: { days: ServiceDayView[] }) {
  return days.map((day) => (
    <ServiceList key={day.key} title={day.label} groups={day.groups} />
  ));
}
