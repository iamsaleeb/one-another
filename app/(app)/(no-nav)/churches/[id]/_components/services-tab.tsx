import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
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
        <ItemTitle>{service.type}</ItemTitle>
      </ItemContent>
      <ItemActions className="text-primary font-semibold">
        {service.time}
      </ItemActions>
    </Item>
  );
}

export function ServicesTab({ church }: ServicesTabProps) {
  const servicesByDay = church.serviceTimes.reduce<
    Record<string, typeof church.serviceTimes>
  >((acc, service) => {
    if (!acc[service.day]) acc[service.day] = [];
    acc[service.day].push(service);
    return acc;
  }, {});

  const hasMore = Object.values(servicesByDay).some(
    (services) => services.length > SHOW_PER_DAY
  );

  return (
    <Collapsible className="flex flex-col gap-5">
      <SectionHeading>Service Schedule</SectionHeading>

      {Object.entries(servicesByDay).map(([day, services]) => (
        <ListCard key={day} title={day}>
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
