import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/section-heading";
import { ServiceDays } from "@/domains/services/components/service-days";
import type { ServiceDayView } from "@/domains/services/schedule";

interface PassionWeekTabProps {
  churchId: string;
  days: ServiceDayView[];
  canManage: boolean;
}

export function PassionWeekTab({
  churchId,
  days,
  canManage,
}: PassionWeekTabProps) {
  return (
    <div className="flex flex-col gap-5">
      {canManage && (
        <Button asChild variant="outline">
          <Link href={`/churches/${churchId}/services/passion-week`}>
            Edit Passion Week
          </Link>
        </Button>
      )}
      <SectionHeading>Passion Week</SectionHeading>
      <ServiceDays days={days} />
    </div>
  );
}
