import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  // Read out but not drawn, on a screen whose tab already names it.
  hideTitle?: boolean;
  className?: string;
}

export function PageHeader({
  title,
  description,
  actions,
  hideTitle = false,
  className,
}: PageHeaderProps) {
  if (hideTitle) return <h1 className="sr-only">{title}</h1>;

  return (
    <header
      className={cn(
        "flex items-center justify-between px-4 pt-5 pb-4",
        className
      )}
    >
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {description && (
          <p className="text-muted-foreground mt-0.5 text-sm">{description}</p>
        )}
      </div>
      {actions}
    </header>
  );
}
