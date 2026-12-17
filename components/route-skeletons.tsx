import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar } from "@/components/ui/avatar";
import { Item, ItemContent, ItemGroup, ItemMedia } from "@/components/ui/item";

// Skeletons shared by the loading.tsx files of routes that look alike, so a
// screen responds the moment it is tapped while its data streams in.

/** The small back-arrow header of the Helpers screens. */
function HelpersHeaderSkeleton({ titleWidth }: { titleWidth: string }) {
  return (
    <div className="flex items-center gap-2 px-4 pt-4 pb-2">
      <Skeleton className="size-5 rounded" />
      <Skeleton className={`h-6 ${titleWidth}`} />
    </div>
  );
}

/** Helpers list of a Church, Organiser, Event or Series. */
export function HelpersListSkeleton() {
  return (
    <div className="bg-background min-h-dvh">
      <HelpersHeaderSkeleton titleWidth="w-40" />
      <div className="flex flex-col gap-3 px-4">
        <Skeleton className="h-9 w-full rounded-lg" />
        {Array.from({ length: 4 }, (_, i) => (
          <Card key={i} className="flex-row items-center gap-3 p-4">
            <Skeleton className="size-10 shrink-0 rounded-full" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-20" />
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

/** One access request opened from a Helpers list. */
export function HelperRequestSkeleton() {
  return (
    <div className="bg-background min-h-dvh">
      <HelpersHeaderSkeleton titleWidth="w-32" />
      <div className="flex flex-col gap-5 px-4 pt-4">
        <div className="flex items-center gap-4">
          <Skeleton className="size-16 shrink-0 rounded-full" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-5 w-20 rounded-full" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
        <Skeleton className="h-28 w-full rounded-xl" />
        <div className="flex gap-2">
          <Skeleton className="h-10 flex-1 rounded-md" />
          <Skeleton className="h-10 flex-1 rounded-md" />
        </div>
      </div>
    </div>
  );
}

/** One labelled input of a form. */
export function FieldSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-10 w-full rounded-lg" />
    </div>
  );
}

/** A titled screen holding one form in a card. */
export function FormCardSkeleton({
  title,
  fields,
}: {
  title: string;
  fields: number;
}) {
  return (
    <div className="mx-auto max-w-lg">
      <PageHeader title={title} />
      <div className="px-4 pb-6">
        <Card className="gap-4 p-5">
          {Array.from({ length: fields }, (_, i) => (
            <FieldSkeleton key={i} />
          ))}
          <Skeleton className="h-10 w-full rounded-lg" />
        </Card>
      </div>
    </div>
  );
}

/** A page of prose, such as the privacy policy. */
export function ArticleSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="mb-6 h-4 w-40" />
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="flex flex-col gap-2 pb-4">
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
        </div>
      ))}
    </div>
  );
}

/**
 * Rows of tappable Items, such as the Manage hub's. Built from the real Item
 * parts, so each row is exactly as tall as the row it stands in for.
 */
export function ItemListSkeleton({
  rows,
  media = "none",
}: {
  rows: number;
  media?: "icon" | "avatar" | "none";
}) {
  return (
    <ItemGroup className="gap-2">
      {Array.from({ length: rows }, (_, i) => (
        <Item key={i} variant="outline">
          {media === "icon" && (
            <ItemMedia variant="icon">
              <Skeleton className="size-full" />
            </ItemMedia>
          )}
          {media === "avatar" && (
            <ItemMedia>
              <Avatar size="lg">
                <Skeleton className="size-full rounded-full" />
              </Avatar>
            </ItemMedia>
          )}
          <ItemContent>
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-48" />
          </ItemContent>
        </Item>
      ))}
    </ItemGroup>
  );
}
