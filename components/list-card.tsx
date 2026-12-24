import { Card } from "@/components/ui/card";
import { ItemGroup } from "@/components/ui/item";
import { SectionLabel } from "@/components/section-label";

interface ListCardProps {
  title?: React.ReactNode;
  // A line under the rows, such as how many more there are.
  note?: React.ReactNode;
  // Rows, split by lines: LinkRow, or anything with role="listitem", which the
  // list needs of each child.
  children: React.ReactNode;
}

// The app's one look for a list of rows: a card, with an optional label above.
export function ListCard({ title, note, children }: ListCardProps) {
  return (
    <section className="flex flex-col gap-2">
      {title && <SectionLabel className="px-1">{title}</SectionLabel>}
      <Card size="flush">
        <ItemGroup spacing="divided">{children}</ItemGroup>
      </Card>
      {note && <p className="text-muted-foreground px-1 text-sm">{note}</p>}
    </section>
  );
}
