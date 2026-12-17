import Link from "next/link";
import { redirect } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import CredentialsForm from "@/components/CredentialsForm";
import { signupAction } from "@/app/actions";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  if (await getCurrentUser()) redirect("/");
  const { deleted } = await searchParams;
  return (
    <AuthShell
      title="Try SpendWatch"
      subtitle="Create an account, verify a card (no charge), then upload your card exports or explore the demo."
    >
      {deleted && <p className="mb-4 rounded-md bg-neutral-100 p-3 text-sm text-neutral-700">Your account and data were deleted.</p>}
      <CredentialsForm
        action={signupAction}
        submitLabel="Create account"
        autoComplete="new-password"
        passwordHint="At least 10 characters."
      />
      <p className="mt-4 text-center text-sm text-neutral-600">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-neutral-900 underline">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
