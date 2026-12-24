import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function DeleteAccountLoading() {
  return (
    <div className="mx-auto max-w-lg">
      <PageHeader
        title="Delete Account"
        description="This is permanent and can't be undone."
      />
      <div className="flex flex-col gap-4 px-4 pb-8">
        <Skeleton className="h-36 w-full rounded-2xl" />
        <Card size="padded">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton variant="control" />
          <Skeleton variant="control" />
        </Card>
      </div>
    </div>
  );
}
