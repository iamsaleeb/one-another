import { CODE_LENGTH } from "../validations/auth";

// The fixed code that signs anyone in, for the seeded test accounts locally
// and on preview deployments. It works only where OTP_DEV_BYPASS=true asks for
// it, and never in production, so a deployment or dev server pointed at real
// accounts can't accept it by accident.
export const DEV_SIGN_IN_CODE = "0".repeat(CODE_LENGTH);

export function devSignInEnabled(): boolean {
  return (
    process.env.VERCEL_ENV !== "production" &&
    process.env.OTP_DEV_BYPASS === "true"
  );
}
