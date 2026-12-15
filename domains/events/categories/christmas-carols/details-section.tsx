import { Card, CardContent } from "@/components/ui/card";
import { SectionLabel } from "@/components/section-label";
import type { CarolsDetails } from "./definition";
import { BodyText } from "@/components/body-text";

function formatStopTime(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${period}`;
}

// A carols Event's route and what to bring, on its Event page. Nothing when
// neither was given.
export function CarolsDetailsSection({ details }: { details: CarolsDetails }) {
  const { route, bring } = details;
  if (route.length === 0 && !bring) return null;

  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        {route.length > 0 && (
          <div className="flex flex-col gap-3">
            <SectionLabel variant="framed" className="text-sm">
              Route
            </SectionLabel>
            <ol className="border-primary/20 flex flex-col gap-2 border-l-2 pl-1">
              {route.map((stop, index) => (
                <li key={stop.id} className="flex items-baseline gap-2 pl-3">
                  <span className="text-primary shrink-0 text-xs font-semibold">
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
            <SectionLabel variant="framed" className="text-sm">
              What to bring
            </SectionLabel>
            <BodyText tone="muted">{bring}</BodyText>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
