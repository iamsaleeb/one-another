import { Skeleton } from "@/components/ui/skeleton";

export default function OnboardingLoading() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 pt-10 pb-10">
      <div className="flex flex-col items-center gap-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-64" />
      </div>
      <Skeleton className="h-2 w-full rounded-full" />
      <div className="flex flex-col gap-4">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton variant="control" className="w-full" />
        <Skeleton variant="control" className="w-full" />
      </div>
      <Skeleton variant="control" className="w-full" />
    </div>
  );
}
