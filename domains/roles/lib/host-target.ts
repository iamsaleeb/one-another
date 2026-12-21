import type { AddressParts } from "@/lib/address";

// Types shared by the server queries and the client pickers; no runtime code,
// so client components may import it.

// An Organiser as forms and pages show it.
export interface OrganiserRef {
  id: string;
  name: string;
}

// Where a new Event or Series could be hosted: a Church the user may place
// one in, whether they may host it as the Church itself, and the Church's
// Organisers they may host it under (see Organiser in GLOSSARY.md).
export interface HostTarget {
  id: string;
  name: string;
  // Where things held at the Church are, if it has an address.
  address?: AddressParts | null;
  hostsDirectly: boolean;
  // `mine`: the user holds a Grant on this Organiser itself, not only one
  // that reaches it through the Church.
  organisers: Array<OrganiserRef & { mine: boolean }>;
}
