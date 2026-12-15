import { Skeleton } from "@/components/ui/skeleton";

export default function ChurchLoading() {
  return (
    <div className="flex flex-col gap-4 px-4 pt-5 pb-8">
      <Skeleton className="h-48 w-full rounded-2xl" />
      <Skeleton className="mx-auto h-6 w-1/2" />
      <Skeleton variant="control" className="mx-auto w-24" />
      <Skeleton className="h-24 w-full rounded-2xl" />
      <Skeleton className="h-24 w-full rounded-2xl" />
    </div>
  );
}
