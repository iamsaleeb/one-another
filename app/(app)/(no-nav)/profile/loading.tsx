import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ItemListSkeleton } from "@/components/route-skeletons";

export default function ProfileLoading() {
  return (
    <div className="flex flex-col gap-6 px-4 pt-2 pb-8">
      <Card size="padded" className="flex-row items-center">
        <Skeleton className="size-16 shrink-0 rounded-full" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-4 w-44" />
        </div>
      </Card>
      <ItemListSkeleton title="Settings" rows={2} media="icon" titleOnly />
      <ItemListSkeleton title="Legal" rows={2} media="icon" titleOnly />
      <ItemListSkeleton title="Account" rows={2} media="icon" titleOnly />
    </div>
  );
}
