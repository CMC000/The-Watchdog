"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { logoutAction } from "@/app/actions";

export default function UserMenu({ email, cardBrand, cardLast4 }: { email: string; cardBrand: string | null; cardLast4: string | null }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${email}`}
        onClick={() => setOpen((o) => !o)}
        className="grid h-9 w-9 place-items-center rounded-full bg-cobalt-tint text-[14px] font-semibold uppercase text-cobalt ring-1 ring-cobalt/15 hover:ring-cobalt/40"
      >
        {email.charAt(0)}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-20 mt-2 w-64 rounded-[12px] border border-line bg-surface p-1.5 shadow-[var(--shadow-pop)]">
          <div className="px-3 py-2.5">
            <p className="truncate text-[14px] font-medium">{email}</p>
            {cardLast4 && (
              <p className="mt-0.5 text-[13px] text-ink-muted">
                <span className="capitalize">{cardBrand ?? "Card"}</span> ending {cardLast4}, verified
              </p>
            )}
          </div>
          <div className="my-1 h-px bg-line" />
          <Link role="menuitem" href="/account" className="block rounded-[8px] px-3 py-2 text-[14px] hover:bg-canvas" onClick={() => setOpen(false)}>
            Account and card
          </Link>
          <form action={logoutAction}>
            <button role="menuitem" type="submit" className="w-full rounded-[8px] px-3 py-2 text-left text-[14px] hover:bg-canvas">
              Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
