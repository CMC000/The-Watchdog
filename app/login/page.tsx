import Link from "next/link";
import { redirect } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import CredentialsForm from "@/components/CredentialsForm";
import { loginAction } from "@/app/actions";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");
  return (
    <AuthShell title="Log in" subtitle="Find SaaS sprawl, duplicate tools and runaway AI/cloud spend.">
      <CredentialsForm action={loginAction} submitLabel="Log in" autoComplete="current-password" />
      <p className="mt-4 text-center text-sm text-neutral-600">
        New here?{" "}
        <Link href="/signup" className="font-medium text-neutral-900 underline">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}
