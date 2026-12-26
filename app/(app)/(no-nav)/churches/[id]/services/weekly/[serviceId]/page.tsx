import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { DeleteServiceButton } from "@/domains/services/components/delete-service-button";
import { ServiceDates } from "@/domains/services/components/service-dates";
import { WeeklyServiceForm } from "@/domains/services/components/weekly-service-form";
import { requireManageServices } from "@/domains/services/manage";
import { serviceLabel } from "@/domains/services/names";
import { cancellableDates } from "@/domains/services/schedule";

interface Props {
  params: Promise<{ id: string; serviceId: string }>;
}

export const metadata = { title: "Edit weekly service" };

export default async function EditWeeklyServicePage({ params }: Props) {
  const { id, serviceId } = await params;
  const { services, now } = await requireManageServices(id);
  const service = services.weekly.find((s) => s.id === serviceId);
  if (!service) notFound();
  const cancelled = new Set(service.cancellations.map((c) => c.date));

  return (
    <div className="mx-auto max-w-lg">
      <PageHeader
        title={serviceLabel(service)}
        actions={
          <DeleteServiceButton
            churchId={id}
            serviceId={serviceId}
            kind="weekly"
            label={serviceLabel(service)}
          />
        }
      />
      <div className="flex flex-col gap-6 px-4 pb-6">
        <Card size="padded">
          <WeeklyServiceForm churchId={id} service={service} />
        </Card>
        <ServiceDates
          kind="weekly"
          serviceId={serviceId}
          dates={cancellableDates(service.day, now.day).map((date) => ({
            date,
            cancelled: cancelled.has(date),
          }))}
        />
      </div>
    </div>
  );
}
