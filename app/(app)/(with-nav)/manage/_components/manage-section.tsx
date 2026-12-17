import { SectionLabel } from "@/components/section-label";
import { ItemGroup } from "@/components/ui/item";

// A titled group of rows, one per level of the Role cascade.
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
