import Link from "next/link";
import { Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { SectionHeading } from "@/components/section-heading";
import { SeriesCard } from "@/domains/series/components/series-card";
import type { getChurchById } from "@/domains/churches/actions/data";

type ChurchWithDetails = NonNullable<Awaited<ReturnType<typeof getChurchById>>>;

interface SeriesTabProps {
  series: ChurchWithDetails["series"];
  canCreate: boolean;
  isFollowing: boolean;
}

export function SeriesTab({ series, canCreate, isFollowing }: SeriesTabProps) {
  return (
    <div className="flex flex-col gap-3">
      <SectionHeading>Series</SectionHeading>
      {series.length === 0 ? (
        <EmptyState
          icon={<Repeat />}
          title="No series yet"
          description={
            isFollowing || canCreate
              ? "New ones show here."
              : "Follow the church to hear about new ones."
          }
          action={
            canCreate && (
              <Button asChild>
                <Link href="/series/create">Create series</Link>
              </Button>
            )
          }
        />
      ) : (
        series.map((s) => <SeriesCard key={s.id} series={s} />)
      )}
    </div>
  );
}
