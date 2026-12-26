import Link from "next/link";
import { CalendarClock, Clock } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { SectionHeading } from "@/components/section-heading";
import {
  ServiceDays,
  ServiceList,
} from "@/domains/services/components/service-days";
import type { ScheduleView } from "@/domains/services/schedule";

interface ServicesTabProps {
  churchId: string;
  view: ScheduleView;
  canManage: boolean;
  onOpenPassionWeek: () => void;
}

export function ServicesTab({
  churchId,
  view,
  canManage,
  onOpenPassionWeek,
}: ServicesTabProps) {
  const { comingUp, weekly, pause, passionWeek } = view;

  return (
    <div className="flex flex-col gap-5">
      {canManage && (
        <Button asChild variant="outline">
          <Link href={`/churches/${churchId}/services`}>Manage services</Link>
        </Button>
      )}

      {comingUp.length > 0 && (
        <>
          <SectionHeading>Coming up</SectionHeading>
          <ServiceList groups={comingUp} />
        </>
      )}

      {pause.state === "now" ? (
        // The weekly times would be wrong this week, so they aren't shown.
        passionWeek ? (
          <EmptyState
            icon={<CalendarClock />}
            title="It's Passion Week"
            description="Weekly services are paused."
            action={
              <Button onClick={onOpenPassionWeek}>
                See Passion Week times
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={<CalendarClock />}
            title="Passion Week times haven't been added yet"
            description="Contact the church to find out when it meets."
          />
        )
      ) : (
        <>
          {weekly.length > 0 && (
            <>
              <SectionHeading>Every week</SectionHeading>
              {pause.state === "upcoming" && (
                <Alert>
                  <CalendarClock />
                  <AlertDescription>
                    Weekly services pause {pause.label}
                  </AlertDescription>
                </Alert>
              )}
              <ServiceDays days={weekly} />
            </>
          )}
          {weekly.length === 0 && comingUp.length === 0 && (
            <EmptyState
              icon={<Clock />}
              title="No service times yet"
              description="Contact the church to find out when it meets."
            />
          )}
        </>
      )}
    </div>
  );
}
