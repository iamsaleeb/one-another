import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export function NearError({
  onRetry,
  children = <>Couldn&apos;t look for what&apos;s near you.</>,
}: {
  onRetry: () => void;
  children?: React.ReactNode;
}) {
  return (
    <Alert variant="destructive">
      <AlertDescription>
        {children}
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      </AlertDescription>
    </Alert>
  );
}
