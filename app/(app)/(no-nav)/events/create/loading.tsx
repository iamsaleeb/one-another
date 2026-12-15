import { FormCardSkeleton } from "@/components/route-skeletons";

export default function CreateEventLoading() {
  return <FormCardSkeleton title="Create Event" fields={4} multiline />;
}
