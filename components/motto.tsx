import {
  RotatingText,
  RotatingTextContainer,
} from "@animate-ui/react/primitives/texts/rotating";
import { cn } from "@/lib/utils";

const WORDS = ["Love", "Serve", "Encourage", "Pray for"];

// The app's motto. Its first word takes turns, on a line of its own so that
// both lines stay centred whatever its length.
export function Motto({
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children">) {
  return (
    <div
      data-slot="motto"
      className={cn(
        "text-muted-foreground flex flex-col items-center text-lg leading-tight",
        className
      )}
      {...props}
    >
      <RotatingTextContainer
        text={WORDS}
        // Without a delay the first word leaves as soon as it shows.
        delay={2500}
        duration={2500}
        y={-20}
        align="center"
        className="text-primary font-semibold"
      >
        <RotatingText />
      </RotatingTextContainer>{" "}
      <span>one another</span>
    </div>
  );
}
