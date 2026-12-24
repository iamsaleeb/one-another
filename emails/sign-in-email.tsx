import * as React from "react";

interface SignInEmailProps {
  otp: string;
}

// The colours of app/globals.css, written out: email apps don't load a
// stylesheet or understand oklch.
const COLOURS = {
  brand: "#0f766e",
  brandTint: "#e7f1f1",
  text: "#1a1714",
  muted: "#5f5a55",
};

export function SignInEmail({ otp }: SignInEmailProps) {
  return (
    <div
      style={{
        fontFamily:
          "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
        maxWidth: 480,
        margin: "0 auto",
        padding: "40px 24px",
        color: COLOURS.text,
      }}
    >
      <h1
        style={{
          fontSize: 24,
          fontWeight: 700,
          marginBottom: 8,
          color: COLOURS.brand,
        }}
      >
        1Another
      </h1>
      <p style={{ fontSize: 16, color: COLOURS.muted, marginBottom: 32 }}>
        Use the code below to sign in to your account.
      </p>
      <div
        style={{
          background: COLOURS.brandTint,
          borderRadius: 20,
          padding: "24px 32px",
          textAlign: "center",
          marginBottom: 32,
        }}
      >
        <p
          style={{
            fontSize: 14,
            color: COLOURS.muted,
            marginTop: 0,
            marginBottom: 8,
          }}
        >
          Your sign-in code
        </p>
        <p
          style={{
            fontSize: 40,
            fontWeight: 700,
            letterSpacing: 8,
            color: COLOURS.brand,
            margin: 0,
          }}
        >
          {otp}
        </p>
      </div>
      <p style={{ fontSize: 14, color: COLOURS.muted }}>
        This code expires in 15 minutes. If you didn&apos;t request this, you
        can safely ignore this email.
      </p>
    </div>
  );
}
