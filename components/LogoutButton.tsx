import { logoutAction } from "@/app/actions";

export default function LogoutButton({ className = "" }: { className?: string }) {
  return (
    <form action={logoutAction}>
      <button type="submit" className={className || "text-sm text-neutral-600 underline hover:text-neutral-900"}>
        Sign out
      </button>
    </form>
  );
}
