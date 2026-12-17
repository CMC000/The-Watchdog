import { logoutAction } from "@/app/actions";

export default function LogoutButton({ className = "" }: { className?: string }) {
  return (
    <form action={logoutAction}>
      <button type="submit" className={className || "rounded-md text-[14px] font-medium text-ink-muted underline-offset-4 hover:text-ink hover:underline"}>
        Sign out
      </button>
    </form>
  );
}
