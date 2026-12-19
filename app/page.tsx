import { getCurrentUser } from "@/lib/session";
import { getDemoPreview } from "@/lib/demoPreview";
import LandingPage from "@/components/landing/LandingPage";

export const dynamic = "force-dynamic";

export default async function Home() {
  const signedIn = Boolean(await getCurrentUser());
  return (
    <LandingPage
      demo={getDemoPreview()}
      primary={signedIn ? { href: "/app", label: "Open dashboard" } : { href: "/signup", label: "Start free" }}
      secondary={signedIn ? undefined : { href: "/login", label: "Log in" }}
      note={signedIn ? undefined : "Card check only. You won't be charged."}
      footerLinks={[
        { href: "/login", label: "Log in" },
        { href: "/signup", label: "Create account" },
      ]}
    />
  );
}
