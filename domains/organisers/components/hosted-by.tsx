import { TextLink } from "@/components/ui/text-link";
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
          <TextLink href={`/organisers/${organiser.id}`}>
            {organiser.name}
          </TextLink>
          {" · "}
        </>
      )}
      <TextLink href={`/churches/${church.id}`}>{church.name}</TextLink>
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
