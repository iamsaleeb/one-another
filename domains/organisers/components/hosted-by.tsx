import Link from "next/link";
import type { OrganiserRef } from "@/domains/roles/lib/host-target";

// Who an Event or Series is shown as coming from (see Hosted by in
// GLOSSARY.md): its Organiser, then its Owning Church.
export interface HostedByProps {
  church: { id: string; name: string };
  organiser: OrganiserRef | null;
}

export function HostedBy({ church, organiser }: HostedByProps) {
  return (
    <span>
      {organiser && (
        <>
          <Link
            href={`/organisers/${organiser.id}`}
            className="text-primary py-3 hover:underline"
          >
            {organiser.name}
          </Link>
          {" · "}
        </>
      )}
      <Link
        href={`/churches/${church.id}`}
        className="text-primary py-3 hover:underline"
      >
        {church.name}
      </Link>
    </span>
  );
}

// The same, as plain text, for places that are already a link (cards).
export function hostedByLabel(
  churchName: string,
  organiserName: string | null | undefined
): string {
  return organiserName ? `${organiserName} · ${churchName}` : churchName;
}
