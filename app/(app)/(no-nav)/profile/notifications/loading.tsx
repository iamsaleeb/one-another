import { PageHeader } from "@/components/page-header";
import { SwitchListSkeleton } from "@/components/route-skeletons";

export default function ProfileNotificationsLoading() {
  return (
    <div>
      <PageHeader title="Notifications" />
      <div className="flex flex-col gap-6 px-4 pb-8">
        <SwitchListSkeleton rows={1} />
        <SwitchListSkeleton rows={4} />
      </div>
    </div>
  );
}
