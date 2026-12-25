import { Suspense } from "react";
import { WelcomeScreen } from "@/components/welcome-screen";
import { SessionProvider } from "@/components/session-provider";

export default function OnboardingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense>
      <SessionProvider>
        <WelcomeScreen>{children}</WelcomeScreen>
      </SessionProvider>
    </Suspense>
  );
}
