import { PageHeader } from "@/components/page-header";
import { ItemListSkeleton } from "@/components/route-skeletons";

export default function ReportsLoading() {
  return (
    <div className="flex flex-col">
      <PageHeader title="Reports" />
      <div className="px-4 pb-6">
        <ItemListSkeleton rows={4} />
      </div>
    </div>
  );
}
