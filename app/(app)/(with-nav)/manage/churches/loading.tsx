import { PageHeader } from "@/components/page-header";
import { ItemListSkeleton } from "@/components/route-skeletons";

export default function ManageChurchesLoading() {
  return (
    <div className="flex flex-col">
      <PageHeader title="My Churches" />
      <div className="px-4 pb-6">
        <ItemListSkeleton rows={3} media="avatar" />
      </div>
    </div>
  );
}
