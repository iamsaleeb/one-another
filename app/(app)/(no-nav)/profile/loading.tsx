import { Fragment } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Item, ItemGroup, ItemSeparator } from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";

function RowSkeleton() {
  return (
    <Item size="sm">
      <Skeleton className="size-5 rounded" />
      <Skeleton className="h-4 w-32 flex-1" />
      <Skeleton className="size-4 rounded" />
    </Item>
  );
}

export default function ProfileLoading() {
  return (
    <div className="bg-background">
      <div className="flex flex-col gap-4 px-4 pt-6 pb-28">
        <Card>
          <CardContent className="flex items-center gap-4">
            <Skeleton className="size-16 shrink-0 rounded-xl" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-4 w-44" />
            </div>
          </CardContent>
        </Card>
        <Card size="flush">
          <ItemGroup>
            <Item size="sm">
              <Skeleton className="h-4 w-16" />
            </Item>
            {Array.from({ length: 3 }, (_, i) => (
              <Fragment key={i}>
                <ItemSeparator />
                <RowSkeleton />
              </Fragment>
            ))}
          </ItemGroup>
        </Card>
        <Card size="flush">
          <ItemGroup>
            <Item size="sm">
              <Skeleton className="h-4 w-12" />
            </Item>
            {Array.from({ length: 2 }, (_, i) => (
              <Fragment key={i}>
                <ItemSeparator />
                <RowSkeleton />
              </Fragment>
            ))}
          </ItemGroup>
        </Card>
      </div>
    </div>
  );
}
