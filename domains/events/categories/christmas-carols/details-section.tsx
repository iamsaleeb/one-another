import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/section-heading";
import type { CarolsDetails } from "./definition";

function formatStopTime(time: string): string {
  const [h = 0, m = 0] = time.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${period}`;
}

// A carols Event's route and what to bring, on its Event page. Nothing when
// neither was given.
export function CarolsDetailsSection({ details }: { details: CarolsDetails }) {
  const { route, bring } = details;
  if (route.length === 0 && !bring) return null;

  return (
    <Card size="padded">
      {route.length > 0 && (
        <div className="flex flex-col gap-3">
          <SectionHeading>Route</SectionHeading>
          <ol className="border-tone flex flex-col gap-2 border-l-2 pl-1">
            {route.map((stop, index) => (
              <li key={stop.id} className="flex items-baseline gap-2 pl-3">
                <span className="text-tone-foreground shrink-0 text-xs font-semibold">
                  {index + 1}
                </span>
                <span className="text-sm font-medium">{stop.place}</span>
                {stop.time && (
                  <span className="text-muted-foreground ml-auto shrink-0 text-xs">
                    {formatStopTime(stop.time)}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}

      {bring && (
        <div className="flex flex-col gap-2">
          <SectionHeading>What to bring</SectionHeading>
          <p className="text-muted-foreground text-sm leading-relaxed whitespace-pre-line">
            {bring}
          </p>
        </div>
      )}
    </Card>
  );
}
