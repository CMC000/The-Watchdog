"use client";
import { useRouter } from "next/navigation";
import { monthLabel } from "@/lib/format";

export default function MonthSelect({ months, value, onChange }: { months: string[]; value: string; onChange?: (month: string) => void }) {
  const router = useRouter();
  return (
    <label className="relative">
      <span className="sr-only">Month</span>
      <select
        className="h-9 appearance-none rounded-[10px] border border-line-strong bg-surface pl-3 pr-8 text-[14px] font-medium text-ink hover:border-ink-faint"
        value={value}
        onChange={(e) => (onChange ? onChange(e.target.value) : router.push(`/app?month=${e.target.value}`))}
      >
        {[...months].reverse().map((m) => (
          <option key={m} value={m}>
            {monthLabel(m, "long")}
          </option>
        ))}
      </select>
      <svg className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted" width="12" height="12" viewBox="0 0 12 12" aria-hidden>
        <path d="M3 4.5 6 7.5l3-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </label>
  );
}
