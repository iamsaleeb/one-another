import Link from "next/link";
import { Plus, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-bold">Organisers</h2>
        {canCreate && (
          <Button asChild size="sm" variant="outline" className="gap-1.5">
            <Link href={`/churches/${churchId}/organisers/new`}>
              <Plus className="size-3.5" />
              Add organiser
            </Link>
          </Button>
        )}
      </div>

      {organisers.length === 0 ? (
        <p className="text-muted-foreground py-4 text-center text-sm">
          No organisers yet. Events and series are hosted by the church itself.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {organisers.map((o) => (
            <Link key={o.id} href={`/organisers/${o.id}`}>
              <Card className="py-0">
                <CardContent className="flex flex-col gap-1 p-4">
                  <div className="flex items-center gap-2">
                    <Users className="text-primary size-4 shrink-0" />
                    <p className="text-base leading-snug font-bold">{o.name}</p>
                  </div>
                  <p className="text-muted-foreground line-clamp-2 text-sm">
                    {o.description}
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
