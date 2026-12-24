import { cn } from "@/lib/utils";

// The background of the screens outside the app itself: signing in and
// setting up a profile.
export function WelcomeScreen({
  className,
  ...props
}: React.ComponentProps<"main">) {
  return (
    <main
      data-slot="welcome-screen"
      className={cn(
        "from-tone-soft to-background pt-safe pb-safe flex min-h-svh flex-col bg-linear-to-b to-50%",
        className
      )}
      {...props}
    />
  );
}
