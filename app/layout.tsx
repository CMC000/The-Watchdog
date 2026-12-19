import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { PAGES_ORIGIN } from "@/lib/site";
import "./globals.css";

// Inter with its optical-size axis: large headlines render with Inter Display's tighter shapes.
const inter = Inter({ subsets: ["latin"], axes: ["opsz"], variable: "--font-inter", display: "swap" });

const title = "SpendWatch: catch SaaS sprawl and runaway AI spend";
const description =
  "SpendWatch reads your corporate card exports and flags runaway AI and cloud bills, duplicate seats and surprise subscriptions.";

// Link previews need absolute image URLs: the Pages site's origin, or the app's own APP_URL.
const siteUrl = process.env.STATIC_DEMO === "1" ? PAGES_ORIGIN : process.env.APP_URL;

export const metadata: Metadata = {
  metadataBase: siteUrl ? new URL(siteUrl) : undefined,
  title: { default: title, template: "%s · SpendWatch" },
  description,
  openGraph: { type: "website", siteName: "SpendWatch", title, description },
  twitter: { card: "summary_large_image", title, description },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen bg-canvas font-sans text-ink">{children}</body>
    </html>
  );
}
