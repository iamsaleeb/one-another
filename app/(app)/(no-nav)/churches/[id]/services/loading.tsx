import { PageHeader } from "@/components/page-header";
import { ItemListSkeleton } from "@/components/route-skeletons";

export default function ServicesLoading() {
  return (
    <div className="pb-8">
      <PageHeader title="Services" />
      <div className="px-4">
        <ItemListSkeleton rows={5} />
      </div>
    </div>
  );
}
