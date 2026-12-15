import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { FieldSkeleton } from "@/components/route-skeletons";

export default function EditProfileLoading() {
  return (
    <div className="bg-background">
      <PageHeader title="Edit Profile" />
      <div className="flex flex-col gap-4 px-4 pt-2 pb-28">
        <Card>
          <CardContent className="flex flex-col gap-5">
            <Skeleton className="size-20 self-center rounded-full" />
            {Array.from({ length: 3 }, (_, i) => (
              <FieldSkeleton key={i} />
            ))}
          </CardContent>
        </Card>
        <Skeleton variant="control" className="w-full" />
      </div>
    </div>
  );
}
