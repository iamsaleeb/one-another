import { Brand } from "@/components/brand";
import { WelcomeScreen } from "@/components/welcome-screen";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <WelcomeScreen className="items-center justify-center gap-10 px-6 md:px-10">
      <div className="flex flex-col items-center gap-2">
        <Brand size="lg" />
        <span className="text-muted-foreground text-sm">
          Connect with your church community
        </span>
      </div>
      {children}
    </WelcomeScreen>
  );
}
