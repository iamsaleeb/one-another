import { Brand } from "@/components/brand";
import { Motto } from "@/components/motto";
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
        <Motto />
      </div>
      {children}
    </WelcomeScreen>
  );
}
