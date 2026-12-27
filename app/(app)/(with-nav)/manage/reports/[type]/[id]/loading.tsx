import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function ReportLoading() {
  return (
    <div className="flex flex-col">
      <PageHeader title="Report" />
      <div className="flex flex-col gap-4 px-4 pb-6">
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton variant="control" />
      </div>
    </div>
  );
}
