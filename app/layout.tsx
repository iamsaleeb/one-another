import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { AppLinkListener } from "@/components/app-link-listener";
import { Toaster } from "@/components/ui/sonner";
import { SITE_OPEN_GRAPH, TAGLINE } from "@/domains/sharing/lib/preview";
import { siteUrl } from "@/lib/site-url";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: { default: "1Another", template: "%s — 1Another" },
  description: TAGLINE,
  openGraph: SITE_OPEN_GRAPH,
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // The font variables go on <html>: that is where Tailwind reads them.
    <html
      lang="en-AU"
      className={`${geistSans.variable} ${geistMono.variable}`}
    >
      <body className="antialiased">
        {children}
        <Toaster />
        <AppLinkListener />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
