import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function ManageChurchesLoading() {
  return (
    <div className="flex flex-col">
      <PageHeader title="My churches" />
      <div className="flex flex-col gap-4 px-4 pb-6">
        <Skeleton className="h-48 w-full rounded-2xl" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
    </div>
  );
}
