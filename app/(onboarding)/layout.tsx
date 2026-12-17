import { Suspense } from "react";
import { SessionProvider } from "@/components/session-provider";
import { SystemBarsStyleSetter } from "@/components/native/system-bars-style";

export default function OnboardingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense>
      <SessionProvider>
        <div className="bg-background pt-safe pb-safe flex min-h-svh flex-col">
          {children}
          <SystemBarsStyleSetter statusBar="background" />
        </div>
      </SessionProvider>
    </Suspense>
  );
}
