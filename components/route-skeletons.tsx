import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";

// Skeletons shared by the loading.tsx files of routes that look alike, so a
// screen responds the moment it is tapped while its data streams in.

/** The small back-arrow header of the Helpers screens. */
function BackHeaderSkeleton({ titleWidth }: { titleWidth: string }) {
  return (
    <div className="flex items-center gap-1 px-4 pt-4 pb-2">
      <div className="size-touch -ml-3 flex shrink-0 items-center justify-center">
        <Skeleton className="size-6 rounded" />
      </div>
      <Skeleton className={`h-6 ${titleWidth}`} />
    </div>
  );
}

/** Helpers list of a Church, Organiser, Event or Series. */
export function HelpersListSkeleton() {
  return (
    <div className="bg-background min-h-dvh">
      <BackHeaderSkeleton titleWidth="w-40" />
      <div className="flex flex-col gap-3 px-4">
        <Skeleton variant="tabs" className="w-full" />
        {Array.from({ length: 4 }, (_, i) => (
          <Card key={i} size="sm">
            <CardContent className="flex items-center gap-3">
              <Skeleton className="size-10 shrink-0 rounded-full" />
              <div className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-20" />
              </div>
            </CardContent>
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
      <BackHeaderSkeleton titleWidth="w-32" />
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
          <Skeleton variant="control" className="flex-1" />
          <Skeleton variant="control" className="flex-1" />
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
      <Skeleton variant="control" className="w-full" />
    </div>
  );
}

/** A titled screen holding one form in a card. */
export function FormCardSkeleton({
  title,
  fields,
  multiline = false,
}: {
  title: string;
  fields: number;
  /** Ends the form with a description box. */
  multiline?: boolean;
}) {
  return (
    <div className="mx-auto max-w-lg">
      <PageHeader title={title} />
      <div className="px-4 pb-6">
        <Card>
          <CardContent className="flex flex-col gap-4">
            {Array.from({ length: fields }, (_, i) => (
              <FieldSkeleton key={i} />
            ))}
            {multiline && (
              <div className="flex flex-col gap-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-24 w-full" />
              </div>
            )}
            <Skeleton variant="control" className="w-full" />
          </CardContent>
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
