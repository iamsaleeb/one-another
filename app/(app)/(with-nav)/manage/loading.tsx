import { PageHeader } from "@/components/page-header";
import { ManageSectionSkeleton } from "./_components/manage-section";

export default function ManageLoading() {
  return (
    <div className="flex flex-col">
      <PageHeader title="Manage" />
      <div className="flex flex-col gap-6 px-4 pb-6">
        <ManageSectionSkeleton />
        <ManageSectionSkeleton />
        <ManageSectionSkeleton />
      </div>
    </div>
  );
}
