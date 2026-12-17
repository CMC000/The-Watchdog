/**
 * Deterministic demo data: 6 full months of a ~25-person startup's card spend, ending
 * with last month. Seeded PRNG => identical output for the same reference date.
 *
 * Planted findings:
 *  - OpenAI API usage jumps from ~$650/mo to ~$4.2k in the final month (spike), spread
 *    across many small usage-threshold charges so it is "hidden" in the statement.
 *  - 3 duplicate subscriptions in the last 3 months: Figma bought separately by Dana Ortiz
 *    and Taylor Brooks (on top of the team plan paid by Priya Patel), and a personal
 *    Notion Plus plan by Jordan Lee (on top of the workspace paid by Sam Rivera).
 *  - ElevenLabs appears for the first time in month 5 at $99 (new recurring).
 */
import type { ParsedRow } from "./csv";
import { dollars } from "./money";

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** The 6 complete months before `ref` as [year, month1to12]. */
export function demoMonths(ref: Date = new Date()): [number, number][] {
  const out: [number, number][] = [];
  let y = ref.getFullYear();
  let m = ref.getMonth() + 1; // current month (1-12)
  for (let i = 0; i < 6; i++) {
    m--;
    if (m === 0) { m = 12; y--; }
    out.unshift([y, m]);
  }
  return out;
}

export function generateDemoRows(ref: Date = new Date()): ParsedRow[] {
  const rand = mulberry32(20260101);
  const between = (lo: number, hi: number) => lo + rand() * (hi - lo);
  const rows: ParsedRow[] = [];
  const months = demoMonths(ref);

  months.forEach(([y, m], i) => {
    const d = (day: number) => `${y}-${pad(m)}-${pad(Math.min(day, 28))}`;
    const add = (day: number, rawMerchant: string, amount: number, cardholder: string) =>
      rows.push({ date: d(day), rawMerchant, amountCents: dollars(amount), cardholder });

    // ---- Cloud ----
    add(3, "AMAZON WEB SERVICES AWS.AMAZON.CO WA", [4210.37, 4352.11, 4418.9, 4507.42, 4601.15, 4688.73][i], "Maya Chen");
    add(2, "GOOGLE *CLOUD 7HJ2K9 cc@google.com", [782.4, 801.16, 795.52, 822.09, 838.77, 851.3][i], "Jordan Lee");
    add(1, "CLOUDFLARE", 25, "Maya Chen");

    // ---- DevTools ----
    add(5, "VERCEL INC. #8812", [162, 171.4, 166.25, 180.8, 176.1, 189.55][i], "Alex Kim");
    add(4, "GITHUB, INC.", 84, "Maya Chen");
    add(6, "DATADOG INC DATADOGHQ.COM", [312.5, 318.75, 326.0, 331.25, 344.5, 352.0][i], "Jordan Lee");
    add(8, "LINEAR ORBIT INC", 64, "Dana Ortiz");
    add(9, "SENTRY.IO FUNCTIONAL SOFTWARE", 52, "Alex Kim");

    // ---- Productivity ----
    add(1, "SLACK T03ABCD1 DUBLIN", 105, "Sam Rivera");
    add(1, "GOOGLE *GSUITE_acme.io", 144, "Sam Rivera");
    add(12, "ZOOM.US 888-799-9666", 15.99, "Chris Novak");
    add(10, "FIGMA *MONTHLY", 45, "Priya Patel"); // team plan: 3 editors
    add(11, "NOTION LABS INC", 96, "Sam Rivera"); // workspace plan
    add(14, "LOOM SUBSCRIPTION", 15, "Taylor Brooks");
    if (i >= 3) {
      // Shadow seats bought outside the team plans
      add(17, "FIGMA", 15, "Dana Ortiz");
      add(19, "FIGMA.COM SF CA", 15, "Taylor Brooks");
      add(21, "NOTION.SO PLUS", 12, "Jordan Lee");
    }

    // ---- AI / LLM ----
    add(7, "ANTHROPIC, PBC", [288.4, 301.1, 296.75, 315.3, 322.9, 309.6][i], "Alex Kim");
    add(15, "OPENAI *CHATGPT SUBSCR", 20, "Alex Kim");
    // OpenAI API is billed in usage-threshold chunks. Final month: the runaway spike.
    const apiTotal = [612.3, 644.8, 655.1, 631.9, 672.45, 4184.6][i];
    const chunks = i === 5 ? 11 : 3;
    let remaining = Math.round(apiTotal * 100);
    for (let c = 0; c < chunks; c++) {
      const cents = c === chunks - 1 ? remaining : Math.round(remaining / (chunks - c) * between(0.85, 1.15));
      remaining -= cents;
      rows.push({ date: d(2 + Math.floor((26 * c) / chunks)), rawMerchant: "OPENAI API 4155551234", amountCents: cents, cardholder: "Alex Kim" });
    }
    if (i >= 4) add(16, "ELEVENLABS.IO", 99, "Taylor Brooks"); // new recurring vendor

    // ---- Non-SaaS noise (excluded from SaaS/AI KPIs) ----
    const people = ["Maya Chen", "Jordan Lee", "Priya Patel", "Sam Rivera", "Alex Kim", "Taylor Brooks", "Chris Novak", "Dana Ortiz"];
    const noise: [string, number, number][] = [
      ["UBER   *TRIP HELP.UBER.COM", 14, 62],
      ["DOORDASH*SWEETGREEN", 18, 95],
      ["DELTA AIR 0062345678901", 240, 610],
      ["AMZN MKTP US*2K4LZ1", 12, 180],
      ["WEWORK 1234 BROADWAY", 450, 450],
      ["STARBUCKS STORE 04512", 5, 24],
      ["LINKEDIN ADS 7823", 300, 900],
      ["MARRIOTT SF DOWNTOWN", 220, 540],
    ];
    const n = 22 + Math.floor(rand() * 8);
    for (let k = 0; k < n; k++) {
      const [merchant, lo, hi] = noise[Math.floor(rand() * noise.length)];
      const who = people[Math.floor(rand() * people.length)];
      add(1 + Math.floor(rand() * 28), merchant, Math.round(between(lo, hi) * 100) / 100, who);
    }
    add(20, "CURSOR AI POWERED IDE", 40, "Alex Kim"); // not in rules dictionary -> LLM fallback / Other
  });

  return rows.sort((a, b) => a.date.localeCompare(b.date) || a.rawMerchant.localeCompare(b.rawMerchant));
}
