import { PageHeader } from "@/components/page-header";
import { ItemListSkeleton } from "@/components/route-skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function InboxLoading() {
  return (
    <div className="flex flex-col">
      <PageHeader title="Inbox" />
      <div className="flex flex-col gap-3 px-4">
        <Skeleton className="h-9 w-full rounded-lg" />
        <ItemListSkeleton rows={5} media="icon" />
      </div>
    </div>
  );
}
