import Link from "next/link";
import { CalendarDays, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LinkRow } from "@/components/link-row";
import { ListCard } from "@/components/list-card";
import { PageHeader } from "@/components/page-header";
import { SectionHeading } from "@/components/section-heading";
import {
  formatDay,
  isInRange,
  passionWeek,
  rangeLabel,
} from "@/lib/coptic-calendar";
import { requireManageServices } from "@/domains/services/manage";
import { detailLabel, serviceLabel } from "@/domains/services/names";
import {
  DAY_LABELS,
  formatServiceTime,
  isOver,
  showsFrom,
  type ServiceFields,
} from "@/domains/services/schedule";

interface Props {
  params: Promise<{ id: string }>;
}

export const metadata = { title: "Services" };

const about = (service: ServiceFields, ...more: string[]) =>
  [
    formatServiceTime(service.startTime, service.endTime),
    detailLabel(service),
    ...more,
  ]
    .filter(Boolean)
    .join(" · ");

function AddButton({ href, children }: { href: string; children: string }) {
  return (
    <Button asChild variant="outline">
      <Link href={href}>
        <Plus />
        {children}
      </Link>
    </Button>
  );
}

export default async function ServicesPage({ params }: Props) {
  const { id } = await params;
  const { name, weekly, dated, now } = await requireManageServices(id);
  const path = `/churches/${id}/services`;
  const byStart = (a: ServiceFields, b: ServiceFields) =>
    a.startTime.localeCompare(b.startTime);

  const week = passionWeek(now.day);
  const inWeek = dated.filter((s) => isInRange(week, s.date)).length;
  const special = dated
    .filter((s) => !isInRange(week, s.date) && !isOver(s, now))
    .sort((a, b) => a.date.localeCompare(b.date) || byStart(a, b));
  const days = Object.entries(DAY_LABELS)
    .map(([day, label]) => ({
      day,
      label,
      services: weekly.filter((s) => s.day === day).sort(byStart),
    }))
    .filter(({ services }) => services.length > 0);

  return (
    <div className="mx-auto max-w-lg pb-8">
      <PageHeader title="Services" description={name} />
      <div className="flex flex-col gap-8 px-4">
        <section className="flex flex-col gap-4">
          <SectionHeading>Weekly</SectionHeading>
          {days.map(({ day, label, services }) => (
            <ListCard key={day} title={label}>
              {services.map((service) => (
                <LinkRow
                  key={service.id}
                  href={`${path}/weekly/${service.id}`}
                  title={serviceLabel(service)}
                  description={about(service)}
                />
              ))}
            </ListCard>
          ))}
          <AddButton href={`${path}/weekly/new`}>Add weekly service</AddButton>
        </section>

        <section className="flex flex-col gap-4">
          <SectionHeading>Special</SectionHeading>
          <p className="text-muted-foreground text-sm">
            Feasts and other services on a date. Members see each from 4 weeks
            before.
          </p>
          {special.length > 0 && (
            <ListCard>
              {special.map((service) => {
                const from = showsFrom(service.date);
                return (
                  <LinkRow
                    key={service.id}
                    href={`${path}/special/${service.id}`}
                    title={`${serviceLabel(service)} · ${formatDay(service.date)}`}
                    description={
                      from > now.day
                        ? about(service, `Shows from ${formatDay(from)}`)
                        : about(service)
                    }
                  />
                );
              })}
            </ListCard>
          )}
          <AddButton href={`${path}/special/new`}>
            Add special service
          </AddButton>
        </section>

        <section className="flex flex-col gap-4">
          <SectionHeading>Passion Week</SectionHeading>
          <ListCard note="Weekly services pause that week.">
            <LinkRow
              href={`${path}/passion-week`}
              icon={<CalendarDays />}
              title={rangeLabel(week)}
              description={
                inWeek === 0
                  ? "Not added yet"
                  : `${inWeek} ${inWeek === 1 ? "service" : "services"}`
              }
            />
          </ListCard>
        </section>
      </div>
    </div>
  );
}
