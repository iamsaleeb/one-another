import { SectionLabel } from "@/components/section-label";
import { ItemGroup } from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";

// A titled group of hub rows, one per level of the role cascade.
export function ManageSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <SectionLabel>{title}</SectionLabel>
      <ItemGroup className="gap-2">{children}</ItemGroup>
    </section>
  );
}

export function ManageSectionSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-[74px] w-full rounded-md" />
    </div>
  );
}
