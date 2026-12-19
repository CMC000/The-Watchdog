// GitHub Pages landing page: same marketing page, but the call to action opens the in-browser demo.
import { getDemoPreview } from "@/lib/demoPreview";
import { REPO_URL } from "@/lib/site";
import LandingPage from "@/components/landing/LandingPage";
import { DEMO_TRUST } from "@/components/landing/Sections";

export default function Home() {
  return (
    <LandingPage
      demo={getDemoPreview()}
      primary={{ href: "/demo/", label: "Try the demo" }}
      note="Runs in your browser. No sign-up."
      trust={DEMO_TRUST}
      footerLinks={[
        { href: "/demo/", label: "Demo" },
        { href: REPO_URL, label: "Source on GitHub", external: true },
      ]}
    />
  );
}
