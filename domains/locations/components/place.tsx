import { formatFullAddress } from "@/lib/address";
import { addressOf, mapsUrl, type Placed } from "../lib/place";

// Where something is held, for its own page: the details, and the address as
// a link to Google Maps.
export function Place({
  placed,
}: {
  placed: Placed & { location: string | null };
}) {
  const address = addressOf(placed);
  if (!address) return <>{placed.location ?? "TBD"}</>;
  return (
    <span className="flex flex-col">
      {placed.location && <span>{placed.location}</span>}
      <a
        href={mapsUrl(address)}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary hover:underline"
      >
        {formatFullAddress(address)}
      </a>
    </span>
  );
}
