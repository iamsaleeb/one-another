import { Skeleton } from "@/components/ui/skeleton";

// Inside the auth layout, which already shows the app name and tagline.
export default function LoginLoading() {
  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-6">
      <Skeleton className="h-6 w-28" />
      <Skeleton className="h-4 w-48" />
      <Skeleton className="h-12 w-full rounded-lg" />
      <Skeleton className="h-12 w-full rounded-lg" />
    </div>
  );
}
