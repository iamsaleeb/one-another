import { PageHeader } from "@/components/page-header";
import { ChurchEventManagersCardSkeleton } from "./_components/church-event-managers-card";

export default function ManageChurchesLoading() {
  return (
    <div className="flex flex-col">
      <PageHeader title="My Churches" />
      <div className="flex flex-col gap-4 px-4 pb-6">
        <ChurchEventManagersCardSkeleton />
        <ChurchEventManagersCardSkeleton />
      </div>
    </div>
  );
}
