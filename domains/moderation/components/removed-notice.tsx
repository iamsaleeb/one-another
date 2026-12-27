import { Ban } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { REMOVED } from "@/domains/events/lib/visibility";

// Tops the page of a removed Event or Series, for those who run it.
export function RemovedNotice({ reason }: { reason: string | null }) {
  return (
    <Alert variant="destructive">
      <Ban />
      <AlertTitle>{REMOVED}</AlertTitle>
      {reason && <AlertDescription>{reason}</AlertDescription>}
    </Alert>
  );
}
