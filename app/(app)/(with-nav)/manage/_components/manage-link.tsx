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

interface ManageLinkProps {
  href: string;
  title: string;
  description: string;
  /** An `ItemMedia`, such as an icon. */
  media?: React.ReactNode;
  /** A person or group's photo, or their initials without one. */
  avatar?: { src: string | null; name: string };
  /** A count or short status, shown as a badge. */
  badge?: React.ReactNode;
}

// One tappable row of the Manage hub and the lists under it.
export function ManageLink({
  href,
  title,
  description,
  media,
  avatar,
  badge,
}: ManageLinkProps) {
  return (
    <div role="listitem">
      <Item asChild variant="outline">
        <Link href={href}>
          {media}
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
