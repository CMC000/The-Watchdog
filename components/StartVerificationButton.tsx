"use client";
import { useActionState } from "react";
import { startVerificationAction, type FormState } from "@/app/actions";

export default function StartVerificationButton() {
  const [state, action, pending] = useActionState<FormState>(startVerificationAction, undefined);
  return (
    <form action={action} className="space-y-3">
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-neutral-700 disabled:opacity-50"
      >
        {pending ? "Opening Stripe…" : "Verify card with Stripe"}
      </button>
      {state?.error && (
        <p className="text-sm text-red-700" role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}
