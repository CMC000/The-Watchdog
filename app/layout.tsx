import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

// Inter with its optical-size axis: large headlines render with Inter Display's tighter shapes.
const inter = Inter({ subsets: ["latin"], axes: ["opsz"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: { default: "SpendWatch: catch SaaS sprawl and runaway AI spend", template: "%s · SpendWatch" },
  description:
    "SpendWatch reads your corporate card exports and flags runaway AI and cloud bills, duplicate seats and surprise subscriptions.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen bg-canvas font-sans text-ink">{children}</body>
    </html>
  );
}
