import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function ManageOrganisersLoading() {
  return (
    <div className="flex flex-col">
      <PageHeader title="My organiser teams" />
      <div className="flex flex-col gap-2 px-4 pb-6">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-[74px] w-full rounded-md" />
        ))}
      </div>
    </div>
  );
}
