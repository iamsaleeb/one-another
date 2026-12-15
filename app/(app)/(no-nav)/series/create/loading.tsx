import { FormCardSkeleton } from "@/components/route-skeletons";

export default function CreateSeriesLoading() {
  return <FormCardSkeleton title="Create Series" fields={3} multiline />;
}
