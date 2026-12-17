import Link from "next/link";
import AuthShell from "@/components/AuthShell";
import DeleteAccountForm from "@/components/DeleteAccountForm";
import LogoutButton from "@/components/LogoutButton";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = await requirePageUser({ verified: false });
  return (
    <AuthShell title="Account">
      <dl className="space-y-3 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-neutral-500">Email</dt>
          <dd className="font-medium">{user.email}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-neutral-500">Verified card</dt>
          <dd className="font-medium">
            {user.cardVerifiedAt ? (
              <>
                <span className="capitalize">{user.cardBrand ?? "Card"}</span> •••• {user.cardLast4 ?? "????"}
              </>
            ) : (
              <Link href="/verify-card" className="underline">
                Not verified
              </Link>
            )}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-neutral-500">Member since</dt>
          <dd>{user.createdAt.slice(0, 10)}</dd>
        </div>
      </dl>
      <div className="mt-6 flex items-center justify-between border-t border-neutral-100 pt-4">
        <Link href="/" className="text-sm font-medium underline">
          ← Back to dashboard
        </Link>
        <LogoutButton />
      </div>
      <div className="mt-6 border-t border-neutral-100 pt-4">
        <h2 className="mb-2 text-sm font-medium text-red-800">Delete account</h2>
        <p className="mb-3 text-xs text-neutral-600">
          Removes your transactions, alerts and login, and deletes your saved card from Stripe. This cannot be undone.
        </p>
        <DeleteAccountForm />
      </div>
    </AuthShell>
  );
}
