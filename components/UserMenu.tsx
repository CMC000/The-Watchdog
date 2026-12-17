import Link from "next/link";
import LogoutButton from "./LogoutButton";

export default function UserMenu({ email, cardBrand, cardLast4 }: { email: string; cardBrand: string | null; cardLast4: string | null }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm">
      <div className="leading-tight">
        <div className="font-medium text-neutral-900">{email}</div>
        {cardLast4 && (
          <div className="text-xs text-neutral-500">
            <span className="capitalize">{cardBrand ?? "Card"}</span> •••• {cardLast4} · verified
          </div>
        )}
      </div>
      <Link href="/account" className="text-neutral-600 underline hover:text-neutral-900">
        Account
      </Link>
      <LogoutButton />
    </div>
  );
}
