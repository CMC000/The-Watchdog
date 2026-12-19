import type { NextConfig } from "next";

/**
 * Two builds from one codebase:
 * - default: the full app (accounts, Stripe, SQLite), served by Node.
 * - STATIC_DEMO=1 (`npm run build:pages`): a static site for GitHub Pages. Only `*.static.tsx` files are
 *   routes, so server pages, API routes and server actions are left out. The demo runs in the browser.
 */
const staticDemo = process.env.STATIC_DEMO === "1";

const nextConfig: NextConfig = staticDemo
  ? {
      output: "export",
      pageExtensions: ["static.tsx", "static.ts"],
      basePath: process.env.PAGES_BASE_PATH ?? "/The-Watchdog",
      trailingSlash: true,
      images: { unoptimized: true },
    }
  : {
      output: "standalone",
      serverExternalPackages: ["better-sqlite3"],
    };

export default nextConfig;
