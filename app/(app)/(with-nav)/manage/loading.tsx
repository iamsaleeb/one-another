import { PageHeader } from "@/components/page-header";
import { ItemListSkeleton } from "@/components/route-skeletons";

export default function ManageLoading() {
  return (
    <div className="flex flex-col">
      <PageHeader title="Manage" />
      <div className="px-4 pb-6">
        <ItemListSkeleton rows={3} media="icon" />
      </div>
    </div>
  );
}
