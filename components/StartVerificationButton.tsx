"use client";
import { useActionState } from "react";
import { startVerificationAction, type FormState } from "@/app/actions";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/ui/Field";

export default function StartVerificationButton() {
  const [state, action, pending] = useActionState<FormState>(startVerificationAction, undefined);
  return (
    <form action={action} className="space-y-3">
      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending ? "Opening Stripe…" : "Continue to Stripe"}
      </Button>
      {state?.error && <FormError>{state.error}</FormError>}
    </form>
  );
}
