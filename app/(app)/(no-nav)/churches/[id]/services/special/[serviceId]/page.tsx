import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { DatedServiceForm } from "@/domains/services/components/dated-service-form";
import { DeleteServiceButton } from "@/domains/services/components/delete-service-button";
import { requireManageServices } from "@/domains/services/manage";
import { serviceLabel } from "@/domains/services/names";

interface Props {
  params: Promise<{ id: string; serviceId: string }>;
}

export const metadata = { title: "Edit special service" };

export default async function EditSpecialServicePage({ params }: Props) {
  const { id, serviceId } = await params;
  const { dated, now } = await requireManageServices(id);
  const service = dated.find((s) => s.id === serviceId);
  if (!service) notFound();

  return (
    <div className="mx-auto max-w-lg">
      <PageHeader
        title={serviceLabel(service)}
        actions={
          <DeleteServiceButton
            churchId={id}
            serviceId={serviceId}
            kind="dated"
            label={serviceLabel(service)}
          />
        }
      />
      <div className="px-4 pb-6">
        <Card size="padded">
          <DatedServiceForm churchId={id} today={now.day} service={service} />
        </Card>
      </div>
    </div>
  );
}
