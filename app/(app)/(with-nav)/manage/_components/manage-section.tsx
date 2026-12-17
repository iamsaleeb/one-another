import { SectionLabel } from "@/components/section-label";
import { ItemGroup } from "@/components/ui/item";

// A titled group of rows, one per level of the Role cascade.
export function ManageSection({
  title,
  note,
  children,
}: {
  title: string;
  /** A line under the rows, such as how many more there are. */
  note?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <SectionLabel>{title}</SectionLabel>
      <ItemGroup spacing="sm">{children}</ItemGroup>
      {note && <p className="text-muted-foreground px-1 text-sm">{note}</p>}
    </section>
  );
}
