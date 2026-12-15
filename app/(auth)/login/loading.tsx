import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

// Inside the auth layout, which already shows the app name and tagline.
export default function LoginLoading() {
  return (
    <Card className="w-full max-w-sm">
      <CardContent className="flex flex-col items-center gap-6">
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-4 w-48" />
        <div className="flex w-full flex-col gap-3">
          <Skeleton className="h-4 w-16" />
          <Skeleton variant="control" className="w-full" />
          <Skeleton variant="control" className="w-full" />
        </div>
      </CardContent>
    </Card>
  );
}
