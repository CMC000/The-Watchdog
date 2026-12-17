import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SpendWatch v0.1",
  description: "Detect SaaS sprawl, duplicate tools and runaway AI/cloud spend from corporate card exports.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased font-sans">{children}</body>
    </html>
  );
}
