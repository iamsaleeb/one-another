import { SectionLabel } from "@/components/section-label";
import { Card } from "@/components/ui/card";

// What the requester wrote with their Access request.
export function RequestMessage({
  label = "Message",
  message,
}: {
  label?: string;
  message: string;
}) {
  return (
    <Card variant="outline" size="compact">
      <SectionLabel>{label}</SectionLabel>
      <p className="text-sm whitespace-pre-line">{message}</p>
    </Card>
  );
}
