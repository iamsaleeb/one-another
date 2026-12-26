import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { WeeklyServiceForm } from "@/domains/services/components/weekly-service-form";
import { requireManageServices } from "@/domains/services/manage";

interface Props {
  params: Promise<{ id: string }>;
}

export const metadata = { title: "New weekly service" };

export default async function NewWeeklyServicePage({ params }: Props) {
  const { id } = await params;
  await requireManageServices(id);

  return (
    <div className="mx-auto max-w-lg">
      <PageHeader title="New weekly service" />
      <div className="px-4 pb-6">
        <Card size="padded">
          <WeeklyServiceForm churchId={id} />
        </Card>
      </div>
    </div>
  );
}
