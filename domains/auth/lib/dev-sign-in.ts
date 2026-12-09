// The fixed code 000000 signs anyone in, for local development and for the
// seeded preview deployments. It is never on in production, and elsewhere only
// where it is asked for (OTP_DEV_BYPASS=true), so a deployment pointed at real
// accounts can't accept it by accident.
export const DEV_SIGN_IN_CODE = "000000";

export function devSignInEnabled(): boolean {
  if (process.env.VERCEL_ENV === "production") return false;
  return (
    process.env.NODE_ENV === "development" ||
    process.env.OTP_DEV_BYPASS === "true"
  );
}
