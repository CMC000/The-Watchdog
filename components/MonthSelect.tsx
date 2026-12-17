"use client";
import { useRouter } from "next/navigation";
import { monthLabel } from "@/lib/format";

export default function MonthSelect({ months, value }: { months: string[]; value: string }) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2 text-sm text-neutral-600">
      Month
      <select
        className="rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm text-neutral-900"
        value={value}
        onChange={(e) => router.push(`/?month=${e.target.value}`)}
      >
        {[...months].reverse().map((m) => (
          <option key={m} value={m}>
            {monthLabel(m, "long")}
          </option>
        ))}
      </select>
    </label>
  );
}
