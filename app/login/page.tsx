import Link from "next/link";
import { redirect } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import CredentialsForm from "@/components/CredentialsForm";
import { loginAction } from "@/app/actions";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Log in" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/app");
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to review this month's alerts."
      footer={
        <>
          New to SpendWatch?{" "}
          <Link href="/signup" className="font-medium text-cobalt hover:text-cobalt-hover hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <CredentialsForm action={loginAction} submitLabel="Log in" autoComplete="current-password" />
    </AuthShell>
  );
}
