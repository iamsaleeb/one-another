import type { HostTarget, OrganiserRef } from "@/domains/roles/lib/host-target";

// The choice of who hosts a new Event or Series within its Church: the
// Church itself, or one of its Organisers (see Organiser in GLOSSARY.md).
// Select items can't have an empty value, so the Church itself has one no
// Organiser id can take.
export const CHURCH_ITSELF = "church";

export interface HostOption {
  value: string;
  label: string;
}

export function hostOptions(target: HostTarget | undefined): HostOption[] {
  if (!target) return [];
  return [
    ...(target.hostsDirectly
      ? [{ value: CHURCH_ITSELF, label: target.name }]
      : []),
    ...target.organisers.map((o) => ({ value: o.id, label: o.name })),
  ];
}

// Whether the form shows "Hosted by". Hidden only when the host can't be
// anything but the Church already chosen above it; a sole Organiser is still
// shown, locked, so the user sees who will host.
export function showsHost(target: HostTarget | undefined): boolean {
  const options = hostOptions(target);
  return (
    options.length > 1 ||
    (options.length === 1 && options[0]?.value !== CHURCH_ITSELF)
  );
}

// The Organiser a form should hold for this Church (null: the Church
// itself). A choice still on offer stands. Otherwise the user's only own
// Organiser, if they hold a Grant on exactly one; else the Church itself if
// they may host as it; else the first Organiser on offer.
export function settleHost(
  target: HostTarget | undefined,
  current: string | null | undefined
): string | null {
  const options = hostOptions(target);
  if (
    current === undefined ||
    !options.some((o) => o.value === (current ?? CHURCH_ITSELF))
  ) {
    const mine = target?.organisers.filter((o) => o.mine) ?? [];
    if (mine[0] && mine.length === 1) return mine[0].id;
    if (target?.hostsDirectly) return null;
    const first = target?.organisers[0];
    return first ? first.id : null;
  }
  return current;
}

// The targets for editing a draft: a draft may stay where it is, whatever
// the user may create, so its current Church and host are always on offer.
export function withCurrentHost(
  targets: HostTarget[],
  church: { id: string; name: string },
  organiser: OrganiserRef | null
): HostTarget[] {
  const current = targets.find((t) => t.id === church.id) ?? {
    ...church,
    hostsDirectly: false,
    organisers: [],
  };
  const kept: HostTarget = {
    ...current,
    hostsDirectly: current.hostsDirectly || organiser === null,
    organisers:
      organiser && !current.organisers.some((o) => o.id === organiser.id)
        ? [{ ...organiser, mine: false }, ...current.organisers]
        : current.organisers,
  };
  return targets.some((t) => t.id === church.id)
    ? targets.map((t) => (t.id === church.id ? kept : t))
    : [kept, ...targets];
}
