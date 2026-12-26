import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { DeleteServiceButton } from "@/domains/services/components/delete-service-button";
import { ServiceDates } from "@/domains/services/components/service-dates";
import { SpecialServiceForm } from "@/domains/services/components/special-service-form";
import { requireManageServices } from "@/domains/services/manage";
import { serviceLabel } from "@/domains/services/names";
import { isCancelled, nextFeastDates } from "@/domains/services/schedule";

interface Props {
  params: Promise<{ id: string; serviceId: string }>;
}

export const metadata = { title: "Edit special service" };

export default async function EditSpecialServicePage({ params }: Props) {
  const { id, serviceId } = await params;
  const { services, now } = await requireManageServices(id);
  const feast = services.feasts.find((s) => s.id === serviceId);
  const service = feast ?? services.dated.find((s) => s.id === serviceId);
  if (!service) notFound();

  return (
    <div className="mx-auto max-w-lg">
      <PageHeader
        title={serviceLabel(service)}
        actions={
          <DeleteServiceButton
            churchId={id}
            serviceId={serviceId}
            kind={feast ? "feast" : "dated"}
            label={serviceLabel(service)}
          />
        }
      />
      <div className="flex flex-col gap-6 px-4 pb-6">
        <Card size="padded">
          <SpecialServiceForm churchId={id} today={now.day} service={service} />
        </Card>
        {feast && (
          <ServiceDates
            kind="feast"
            serviceId={serviceId}
            dates={nextFeastDates(feast, now).map((date) => ({
              date,
              cancelled: isCancelled(feast, date),
            }))}
          />
        )}
      </div>
    </div>
  );
}
