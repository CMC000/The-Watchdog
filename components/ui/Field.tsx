export const inputClass =
  "mt-1.5 block h-11 w-full rounded-[10px] border border-line-strong bg-surface px-3.5 text-[15px] text-ink placeholder:text-ink-faint transition-colors hover:border-ink-faint focus:border-cobalt focus:outline-none focus:ring-4 focus:ring-cobalt/15";

export function FormError({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-[10px] bg-spike-tint px-3.5 py-2.5 text-[14px] text-spike" role="alert">
      {children}
    </p>
  );
}
