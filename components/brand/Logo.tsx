import Link from "next/link";

/** Original mark: a rounded card with an upward spike line running across it. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="1" y="5" width="30" height="22" rx="6" fill="#2F5BEA" />
      <rect x="1" y="10" width="30" height="3.2" fill="#1A3AA8" opacity="0.55" />
      <path d="M5.5 22.5h5l2.6-3.2 2.8 2.4 4.4-8.2 2.2 4h4" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Logo({ href = "/", size = 28, compact = false }: { href?: string; size?: number; compact?: boolean }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 rounded-md text-[17px] font-semibold tracking-[-0.01em] text-ink">
      <LogoMark size={size} />
      <span className={compact ? "sr-only sm:not-sr-only" : undefined}>SpendWatch</span>
    </Link>
  );
}
