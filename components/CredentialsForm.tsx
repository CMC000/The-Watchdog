"use client";
import { useActionState } from "react";
import type { FormState } from "@/app/actions";
import { Button } from "@/components/ui/Button";
import { FormError, inputClass } from "@/components/ui/Field";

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
    <form action={formAction} className="space-y-5">
      <label className="block text-[14px] font-medium">
        Work email
        <input
          name="email"
          type="email"
          key={state?.email ?? ""}
          defaultValue={state?.email}
          required
          autoComplete="email"
          className={inputClass}
        />
      </label>
      <label className="block text-[14px] font-medium">
        Password
        <input
          name="password"
          type="password"
          required
          minLength={autoComplete === "new-password" ? 10 : undefined}
          autoComplete={autoComplete}
          className={inputClass}
        />
        {passwordHint && <span className="mt-1.5 block text-[13px] font-normal text-ink-muted">{passwordHint}</span>}
      </label>
      {state?.error && <FormError>{state.error}</FormError>}
      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending ? "Please wait…" : submitLabel}
      </Button>
    </form>
  );
}
