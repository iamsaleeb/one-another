import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function DeleteAccountLoading() {
  return (
    <div className="bg-background">
      <div className="flex flex-col gap-4 px-4 pt-6 pb-28">
        <div className="flex flex-col items-center gap-3 py-4">
          <Skeleton className="size-12 rounded-full" />
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-56" />
        </div>
        <Skeleton className="h-36 w-full rounded-2xl" />
        <Card size="sm">
          <CardContent className="flex flex-col gap-4">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton variant="control" className="w-full" />
            <Skeleton variant="control" className="w-full" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
