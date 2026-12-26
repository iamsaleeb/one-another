import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { SpecialServiceForm } from "@/domains/services/components/special-service-form";
import { requireManageServices } from "@/domains/services/manage";

interface Props {
  params: Promise<{ id: string }>;
}

export const metadata = { title: "New special service" };

export default async function NewSpecialServicePage({ params }: Props) {
  const { id } = await params;
  const { now } = await requireManageServices(id);

  return (
    <div className="mx-auto max-w-lg">
      <PageHeader title="New special service" />
      <div className="px-4 pb-6">
        <Card size="padded">
          <SpecialServiceForm churchId={id} today={now.day} />
        </Card>
      </div>
    </div>
  );
}
