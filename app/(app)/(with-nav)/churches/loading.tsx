import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function ChurchesLoading() {
  return (
    <div className="flex flex-col">
      <PageHeader title="Churches" />
      <div className="flex flex-col gap-3 px-4">
        <Skeleton className="h-9 w-full rounded-lg" />
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 w-full rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
