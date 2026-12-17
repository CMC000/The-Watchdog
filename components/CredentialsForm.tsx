"use client";
import { useActionState } from "react";
import type { FormState } from "@/app/actions";

export default function CredentialsForm({
  action,
  submitLabel,
  passwordHint,
  autoComplete,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  submitLabel: string;
  passwordHint?: string;
  autoComplete: "current-password" | "new-password";
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-4">
      <label className="block text-sm">
        <span className="text-neutral-700">Work email</span>
        <input
          name="email"
          type="email"
          key={state?.email ?? ""}
          defaultValue={state?.email}
          required
          autoComplete="email"
          className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 outline-none focus:border-neutral-900"
        />
      </label>
      <label className="block text-sm">
        <span className="text-neutral-700">Password</span>
        <input
          name="password"
          type="password"
          required
          minLength={autoComplete === "new-password" ? 10 : undefined}
          autoComplete={autoComplete}
          className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 outline-none focus:border-neutral-900"
        />
        {passwordHint && <span className="mt-1 block text-xs text-neutral-500">{passwordHint}</span>}
      </label>
      {state?.error && (
        <p className="text-sm text-red-700" role="alert">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-neutral-700 disabled:opacity-50"
      >
        {pending ? "Please wait…" : submitLabel}
      </button>
    </form>
  );
}
