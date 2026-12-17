/**
 * OPTIONAL LLM fallback — only for merchant strings the deterministic rules dictionary
 * does not recognise. Disabled unless ANTHROPIC_API_KEY is set. It only assigns a vendor
 * name + category label; it never touches amounts, aggregations or alert thresholds.
 */
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { Category } from "./types";

const ClassificationSchema = z.object({
  results: z.array(
    z.object({
      input: z.string(),
      vendor: z.string(),
      category: z.enum(["Cloud", "AI/LLM", "Productivity", "DevTools", "Other"]),
    }),
  ),
});

export function llmEnabled(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export async function classifyMerchants(
  merchants: string[],
): Promise<Map<string, { vendor: string; category: Category }>> {
  const out = new Map<string, { vendor: string; category: Category }>();
  if (!llmEnabled() || merchants.length === 0) return out;

  const client = new Anthropic();
  const model = process.env.SPENDWATCH_LLM_MODEL || "claude-opus-5-5";

  for (let i = 0; i < merchants.length; i += 100) {
    const batch = merchants.slice(i, i + 100);
    try {
      const response = await client.beta.messages.parse({
        model,
        max_tokens: 16000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "low", format: zodOutputFormat(ClassificationSchema) },
        system:
          "You normalize corporate card merchant descriptors. For each input string, return the canonical " +
          "vendor/company name (short, e.g. 'OpenAI', 'Retool', 'Uber') and one category: " +
          "Cloud (infrastructure/hosting), AI/LLM (AI model or AI-product subscriptions), " +
          "Productivity (collaboration/office SaaS), DevTools (developer/engineering SaaS), " +
          "Other (anything that is not software: travel, food, hardware, ads, etc.). " +
          "Echo each input string exactly in `input`.",
        messages: [{ role: "user", content: JSON.stringify(batch) }],
      });
      if (response.stop_reason === "refusal" || !response.parsed_output) continue;
      for (const r of response.parsed_output.results) {
        if (batch.includes(r.input) && r.vendor.trim()) {
          out.set(r.input, { vendor: r.vendor.trim().slice(0, 60), category: r.category });
        }
      }
    } catch (err) {
      // Fallback is best-effort; unknown merchants simply stay "Other".
      console.warn("[spendwatch] LLM merchant classification failed:", err instanceof Error ? err.message : err);
    }
  }
  return out;
}
