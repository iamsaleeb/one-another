import { ChevronDown, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { ListCard } from "@/components/list-card";
import { SectionHeading } from "@/components/section-heading";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  groupByDay,
  SERVICE_TYPE_LABELS,
} from "@/domains/churches/lib/service-times";
import type { getChurchById } from "@/domains/churches/actions/data";

type ChurchWithDetails = NonNullable<Awaited<ReturnType<typeof getChurchById>>>;
type ServiceTime = ChurchWithDetails["serviceTimes"][number];

interface ServicesTabProps {
  church: ChurchWithDetails;
}

const SHOW_PER_DAY = 2;

function ServiceRow({ service }: { service: ServiceTime }) {
  return (
    <Item size="sm" role="listitem">
      <ItemContent>
        <ItemTitle>{SERVICE_TYPE_LABELS[service.type]}</ItemTitle>
      </ItemContent>
      <ItemActions className="text-primary font-semibold">
        {service.time}
      </ItemActions>
    </Item>
  );
}

export function ServicesTab({ church }: ServicesTabProps) {
  const days = groupByDay(church.serviceTimes);
  const hasMore = days.some(({ services }) => services.length > SHOW_PER_DAY);

  return (
    <Collapsible className="flex flex-col gap-5">
      <SectionHeading>Service Schedule</SectionHeading>

      {days.length === 0 && (
        <EmptyState
          icon={<Clock />}
          title="No service times yet"
          description="Contact the church to find out when it meets."
        />
      )}

      {days.map(({ day, label, services }) => (
        <ListCard key={day} title={label}>
          {services.slice(0, SHOW_PER_DAY).map((service) => (
            <ServiceRow key={service.id} service={service} />
          ))}
          {services.length > SHOW_PER_DAY && (
            <CollapsibleContent role="listitem">
              <ItemGroup spacing="divided">
                {services.slice(SHOW_PER_DAY).map((service) => (
                  <ServiceRow key={service.id} service={service} />
                ))}
              </ItemGroup>
            </CollapsibleContent>
          )}
        </ListCard>
      ))}

      {hasMore && (
        <CollapsibleTrigger asChild>
          <Button variant="link" className="group self-start px-0">
            <span className="group-data-[state=open]:hidden">See more</span>
            <span className="hidden group-data-[state=open]:inline">
              See less
            </span>
            <ChevronDown className="transition-transform group-data-[state=open]:rotate-180" />
          </Button>
        </CollapsibleTrigger>
      )}
    </Collapsible>
  );
}
