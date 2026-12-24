import Link from "next/link";
import { Plus, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { LinkRow } from "@/components/link-row";
import { ListCard } from "@/components/list-card";
import { SectionHeading } from "@/components/section-heading";
import type { getChurchById } from "@/domains/churches/actions/data";

type ChurchWithDetails = NonNullable<Awaited<ReturnType<typeof getChurchById>>>;

interface OrganisersTabProps {
  churchId: string;
  organisers: ChurchWithDetails["organisers"];
  // Church admins add Organisers (see Organiser in GLOSSARY.md).
  canCreate: boolean;
}

export function OrganisersTab({
  churchId,
  organisers,
  canCreate,
}: OrganisersTabProps) {
  return (
    <div className="flex flex-col gap-3">
      <SectionHeading
        action={
          canCreate && (
            <Button asChild size="sm" variant="outline">
              <Link href={`/churches/${churchId}/organisers/new`}>
                <Plus />
                Add organiser
              </Link>
            </Button>
          )
        }
      >
        Organisers
      </SectionHeading>

      {organisers.length === 0 ? (
        <EmptyState
          icon={<UsersRound />}
          title="No organisers yet"
          description="Events and series are hosted by the church itself."
        />
      ) : (
        <ListCard>
          {organisers.map((o) => (
            <LinkRow
              key={o.id}
              href={`/organisers/${o.id}`}
              avatar={{ src: o.photoUrl, name: o.name }}
              title={o.name}
              description={o.description}
            />
          ))}
        </ListCard>
      )}
    </div>
  );
}
