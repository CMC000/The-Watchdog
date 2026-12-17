"use client";
import { useActionState } from "react";
import { deleteAccountAction } from "@/app/actions";
import { Button } from "@/components/ui/Button";
import { FormError, inputClass } from "@/components/ui/Field";

export default function DeleteAccountForm() {
  const [state, action, pending] = useActionState(deleteAccountAction, undefined);
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm("Permanently delete your account, all uploaded transactions and your saved card?")) e.preventDefault();
      }}
      className="max-w-sm space-y-4"
    >
      <label className="block text-[14px] font-medium">
        Confirm with your password
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className={inputClass}
        />
      </label>
      {state?.error && <FormError>{state.error}</FormError>}
      <Button type="submit" variant="danger" disabled={pending}>
        {pending ? "Deleting…" : "Delete account"}
      </Button>
    </form>
  );
}
