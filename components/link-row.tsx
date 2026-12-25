import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { getInitials } from "@/lib/utils";

interface LinkRowProps {
  href: string;
  title: string;
  description?: string;
  /** An icon element, shown before the title. */
  icon?: React.ReactNode;
  /** A person or group's photo, or their initials without one. */
  avatar?: { src: string | null; name: string };
  /** A count or short status, shown as a badge. */
  badge?: React.ReactNode;
  /** Red, for a row that leads to deleting something. */
  destructive?: boolean;
}

// One tappable row that opens a screen. Goes in a ListCard.
export function LinkRow({
  href,
  title,
  description,
  icon,
  avatar,
  badge,
  destructive = false,
}: LinkRowProps) {
  return (
    <div role="listitem">
      <Item
        asChild
        size="sm"
        className={destructive ? "text-destructive" : undefined}
      >
        <Link href={href}>
          {icon && (
            <ItemMedia variant={destructive ? "destructive" : "tone"}>
              {icon}
            </ItemMedia>
          )}
          {avatar && (
            <ItemMedia>
              <Avatar size="lg">
                <AvatarImage src={avatar.src ?? ""} alt="" />
                <AvatarFallback>{getInitials(avatar.name)}</AvatarFallback>
              </Avatar>
            </ItemMedia>
          )}
          <ItemContent>
            <ItemTitle variant="truncate">{title}</ItemTitle>
            {description && <ItemDescription>{description}</ItemDescription>}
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
