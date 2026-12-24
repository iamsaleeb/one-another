import { cn } from "@/lib/utils";

// The bar with a screen's main action, floating over its bottom edge like the
// tab bar does. Give the screen `pb-floating-bar`, so its end clears it.
export function FloatingBar({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="floating-bar"
      className={cn(
        "floating-bar z-10 flex min-h-(--floating-bar-height) items-center justify-between gap-4 py-2.5 pr-3 pl-5",
        className
      )}
      {...props}
    />
  );
}

// What the bar says beside its action: a small label over a value.
export function FloatingBarInfo({
  label,
  note,
  children,
}: {
  label: string;
  note?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="text-base leading-tight font-semibold">{children}</p>
      {note && <p className="text-muted-foreground text-xs">{note}</p>}
    </div>
  );
}
