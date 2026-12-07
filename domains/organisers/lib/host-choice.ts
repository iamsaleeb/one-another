import type { HostTarget } from "@/domains/roles/lib/scopes";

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

// The Organiser a form should hold for this Church (null: the Church
// itself). A choice still on offer stands; otherwise the Church itself if
// the user may host as it, else their first Organiser.
export function settleHost(
  target: HostTarget | undefined,
  current: string | null | undefined
): string | null {
  const options = hostOptions(target);
  const chosen = current ?? CHURCH_ITSELF;
  const pick = options.some((o) => o.value === chosen)
    ? chosen
    : (options[0]?.value ?? CHURCH_ITSELF);
  return pick === CHURCH_ITSELF ? null : pick;
}

// The targets for editing a draft: a draft may stay where it is, whatever
// the user may create, so its current Church and host are always on offer.
export function withCurrentHost(
  targets: HostTarget[],
  church: { id: string; name: string },
  organiser: { id: string; name: string } | null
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
        ? [organiser, ...current.organisers]
        : current.organisers,
  };
  return targets.some((t) => t.id === church.id)
    ? targets.map((t) => (t.id === church.id ? kept : t))
    : [kept, ...targets];
}
