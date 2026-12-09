import { Suspense } from "react";
import { UnifiedAuthForm } from "@/domains/auth/components/unified-auth-form";

export default function LoginPage() {
  return (
    <Suspense>
      <UnifiedAuthForm className="w-full max-w-sm" />
    </Suspense>
  );
}
