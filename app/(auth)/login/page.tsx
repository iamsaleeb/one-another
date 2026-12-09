import { Suspense } from "react";
import { UnifiedAuthForm } from "@/domains/auth/components/unified-auth-form";
import { devSignInEnabled } from "@/domains/auth/lib/dev-sign-in";

const devMode = devSignInEnabled();

export default function LoginPage() {
  return (
    <Suspense>
      <UnifiedAuthForm className="w-full max-w-sm" devMode={devMode} />
    </Suspense>
  );
}
