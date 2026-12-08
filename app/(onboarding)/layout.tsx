import { Suspense } from "react";
import { SessionProvider } from "@/components/session-provider";
import { StatusBarStyle } from "@/components/native/status-bar-style";

export default function OnboardingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense>
      <StatusBarStyle text="dark" />
      <SessionProvider>
        <div className="bg-background pt-safe pb-safe flex min-h-svh flex-col">
          {children}
        </div>
      </SessionProvider>
    </Suspense>
  );
}
