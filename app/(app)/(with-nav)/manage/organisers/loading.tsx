import { PageHeader } from "@/components/page-header";
import { ItemListSkeleton } from "@/components/route-skeletons";

export default function ManageOrganisersLoading() {
  return (
    <div className="flex flex-col">
      <PageHeader title="My Organisers" />
      <div className="px-4 pb-6">
        <ItemListSkeleton rows={3} media="avatar" />
      </div>
    </div>
  );
}
