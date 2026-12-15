import { Card, CardContent } from "@/components/ui/card";
import { redirect } from "next/navigation";
import { CreateSeriesForm } from "./_components/create-series-form";
import { PageHeader } from "@/components/page-header";
import { getHostTargets, getSessionUserId } from "@/domains/roles";

export default async function CreateSeriesPage() {
  if (!(await getSessionUserId())) redirect("/");

  const churches = await getHostTargets("create_series");
  if (churches.length === 0) redirect("/");

  return (
    <div className="mx-auto max-w-lg">
      <PageHeader title="Create Series" />
      <div className="px-4 pb-6">
        <Card>
          <CardContent>
            <CreateSeriesForm churches={churches} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
