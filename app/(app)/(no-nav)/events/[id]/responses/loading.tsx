import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function EventResponsesLoading() {
  return (
    <div className="flex flex-col pb-28">
      <PageHeader title="Responses" />
      <div className="px-4">
        <Card className="gap-3 p-4">
          <Skeleton className="h-8 w-full rounded-md" />
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-6 w-full" />
          ))}
        </Card>
      </div>
    </div>
  );
}
