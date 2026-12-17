"use client";
import { useActionState } from "react";
import { deleteAccountAction } from "@/app/actions";

export default function DeleteAccountForm() {
  const [state, action, pending] = useActionState(deleteAccountAction, undefined);
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm("Permanently delete your account, all uploaded transactions and your saved card?")) e.preventDefault();
      }}
      className="space-y-3"
    >
      <label className="block text-sm">
        <span className="text-neutral-700">Confirm with your password</span>
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 outline-none focus:border-neutral-900"
        />
      </label>
      {state?.error && (
        <p className="text-sm text-red-700" role="alert">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 disabled:opacity-50"
      >
        {pending ? "Deleting…" : "Delete account"}
      </button>
    </form>
  );
}
