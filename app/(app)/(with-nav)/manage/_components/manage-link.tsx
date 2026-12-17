import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui/item";

interface ManageLinkProps {
  href: string;
  title: string;
  description: string;
  /** An `ItemMedia`: an icon, or a photo. */
  media?: React.ReactNode;
  /** A count or short status, shown as a badge. */
  badge?: React.ReactNode;
}

// One tappable row of the Manage hub and the lists under it.
export function ManageLink({
  href,
  title,
  description,
  media,
  badge,
}: ManageLinkProps) {
  return (
    <div role="listitem">
      <Item asChild variant="outline">
        <Link href={href}>
          {media}
          <ItemContent className="min-w-0">
            <ItemTitle className="w-full truncate">{title}</ItemTitle>
            <ItemDescription>{description}</ItemDescription>
          </ItemContent>
          <ItemActions>
            {badge !== undefined && <Badge variant="soft">{badge}</Badge>}
            <ChevronRight className="text-muted-foreground size-4" />
          </ItemActions>
        </Link>
      </Item>
    </div>
  );
}
