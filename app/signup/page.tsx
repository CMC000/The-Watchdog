import Link from "next/link";
import { redirect } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import CredentialsForm from "@/components/CredentialsForm";
import { signupAction } from "@/app/actions";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create your account" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  if (await getCurrentUser()) redirect("/app");
  const { deleted } = await searchParams;
  return (
    <AuthShell
      step={1}
      title="Create your account"
      subtitle="Next you'll verify a card with Stripe. You won't be charged."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-cobalt hover:text-cobalt-hover hover:underline">
            Log in
          </Link>
        </>
      }
    >
      {deleted && (
        <p className="mb-6 rounded-[10px] bg-canvas px-3.5 py-2.5 text-[14px] text-ink-muted" role="status">
          Your account, data and saved card were deleted.
        </p>
      )}
      <CredentialsForm action={signupAction} submitLabel="Create account" autoComplete="new-password" passwordHint="At least 10 characters." />
    </AuthShell>
  );
}
