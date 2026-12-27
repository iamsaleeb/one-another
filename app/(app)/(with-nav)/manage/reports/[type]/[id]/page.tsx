import { notFound } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import type { ReportStatus } from "@prisma/client";
import { ImageIcon } from "lucide-react";
import { CoverImage } from "@/components/cover-image";
import { PageHeader } from "@/components/page-header";
import { SectionLabel } from "@/components/section-label";
import { TextLink } from "@/components/text-link";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requesterName } from "@/domains/access-requests/lib/labels";
import { RemovedNotice } from "@/domains/moderation/components/removed-notice";
import { ReviewActions } from "@/domains/moderation/components/review-actions";
import { getReportDetail } from "@/domains/moderation/dal/reports";
import {
  type ReportSnapshot,
  REASON_LABELS,
  TARGET_LABELS,
  targetFromPath,
  targetHref,
} from "@/domains/moderation/lib/targets";
import { requireSignedIn } from "@/domains/roles";
import { isPlatformAdmin } from "@/domains/roles/lib/ability";

interface Props {
  params: Promise<{ type: string; id: string }>;
}

// Static on purpose: metadata renders before the permission check below.
export const metadata = { title: "Report" };

const RESOLVED: Record<Exclude<ReportStatus, "OPEN">, string> = {
  DISMISSED: "Dismissed",
  HANDLED: "Handled",
  REMOVED: "Removed",
};

// Everything reported about one target, and what to do about it.
export default async function ReportPage({ params }: Props) {
  const [{ type, id }, { ability }] = await Promise.all([
    params,
    requireSignedIn(),
  ]);
  if (!isPlatformAdmin(ability)) notFound();

  const target = targetFromPath(type, id);
  const detail = target && (await getReportDetail(ability, target));
  if (!detail) notFound();

  const { snapshot, reports, exists, removed, inRemovedSeries } = detail;
  const { seenOn } = snapshot;
  // A person has no page of their own, so theirs is where they were seen.
  const viewHref = targetHref(seenOn ?? detail.target);

  return (
    <div className="flex flex-col">
      <PageHeader
        title={snapshot.name}
        description={TARGET_LABELS[detail.target.type]}
      />
      <div className="flex flex-col gap-4 px-4 pb-6">
        {removed && <RemovedNotice reason={removed.reason} />}

        <Card size="padded">
          <SectionLabel>As reported</SectionLabel>
          <Reported snapshot={snapshot} />
          {seenOn && (
            <p className="text-muted-foreground text-sm">
              Seen on {seenOn.name}
            </p>
          )}
          {detail.createdByName && (
            <p className="text-muted-foreground text-sm">
              Created by {detail.createdByName}
            </p>
          )}
          {!exists ? (
            <p className="text-muted-foreground text-sm">
              It has since been deleted.
            </p>
          ) : (
            viewHref && <TextLink href={viewHref}>View</TextLink>
          )}
        </Card>

        <ReviewActions
          target={detail.target}
          hasOpen={reports.some((r) => r.status === "OPEN")}
          exists={exists}
          removed={!!removed}
          inRemovedSeries={inRemovedSeries}
        />

        <section className="flex flex-col gap-2">
          <SectionLabel className="px-1">Reports</SectionLabel>
          {reports.map((r) => (
            <Card key={r.id} size="padded">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <p className="font-semibold">{REASON_LABELS[r.reason]}</p>
                  <p
                    className="text-muted-foreground text-xs"
                    suppressHydrationWarning
                  >
                    {requesterName(r.reporterName)},{" "}
                    {formatDistanceToNow(r.createdAt, { addSuffix: true })}
                  </p>
                </div>
                {r.status === "OPEN" && <Badge variant="soft">Open</Badge>}
              </div>
              {r.note && (
                <p className="text-sm wrap-anywhere whitespace-pre-line">
                  {r.note}
                </p>
              )}
              {r.saw && (
                <Card variant="outline" size="compact">
                  <SectionLabel>What they saw</SectionLabel>
                  <Reported snapshot={r.saw} />
                </Card>
              )}
              {r.status !== "OPEN" && r.resolvedAt && (
                <p
                  className="text-muted-foreground text-sm"
                  suppressHydrationWarning
                >
                  {RESOLVED[r.status]} by {requesterName(r.resolvedByName)},{" "}
                  {formatDistanceToNow(r.resolvedAt, { addSuffix: true })}
                </p>
              )}
            </Card>
          ))}
        </section>
      </div>
    </div>
  );
}

function Reported({ snapshot }: { snapshot: ReportSnapshot }) {
  return (
    <>
      {snapshot.photoUrl && (
        <CoverImage
          src={snapshot.photoUrl}
          icon={ImageIcon}
          sizes="(max-width: 512px) 100vw, 512px"
          className="h-40 w-full rounded-xl"
        />
      )}
      <p className="font-semibold wrap-anywhere">{snapshot.name}</p>
      {snapshot.text && (
        <p className="text-sm leading-relaxed wrap-anywhere whitespace-pre-line">
          {snapshot.text}
        </p>
      )}
    </>
  );
}
