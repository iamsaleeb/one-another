import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";

interface ManageLinkProps {
  href: string;
  icon: LucideIcon;
  title: string;
  description: string;
  count?: number;
}

// One row of the Manage hub: where it goes, and how many things are there.
export function ManageLink({
  href,
  icon: Icon,
  title,
  description,
  count,
}: ManageLinkProps) {
  return (
    <div role="listitem">
      <Item asChild variant="outline">
        <Link href={href}>
          <ItemMedia variant="icon">
            <Icon />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>{title}</ItemTitle>
            <ItemDescription>{description}</ItemDescription>
          </ItemContent>
          <ItemActions>
            {count !== undefined && <Badge variant="soft">{count}</Badge>}
            <ChevronRight className="text-muted-foreground size-4" />
          </ItemActions>
        </Link>
      </Item>
    </div>
  );
}
