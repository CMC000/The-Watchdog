import type { Category } from "./types";

export interface VendorRule {
  vendor: string;
  category: Category;
  patterns: RegExp[];
}

/**
 * Deterministic merchant dictionary. ORDER MATTERS: more specific rules first
 * (e.g. Google Workspace before GCP, GitHub before Microsoft).
 * Patterns run against the output of cleanMerchant() (uppercase, punctuation collapsed).
 */
export const VENDOR_RULES: VendorRule[] = [
  // ---- AI / LLM ----
  { vendor: "OpenAI", category: "AI/LLM", patterns: [/\bOPENAI\b/, /\bCHATGPT\b/, /\bOPEN AI\b/] },
  { vendor: "Anthropic", category: "AI/LLM", patterns: [/\bANTHROPIC\b/, /\bCLAUDE\s*(AI|\.AI|PRO|TEAM|MAX)\b/] },
  { vendor: "Midjourney", category: "AI/LLM", patterns: [/\bMIDJOURNEY\b/] },
  { vendor: "Perplexity", category: "AI/LLM", patterns: [/\bPERPLEXITY\b/] },
  { vendor: "Cohere", category: "AI/LLM", patterns: [/\bCOHERE\b/] },
  { vendor: "Hugging Face", category: "AI/LLM", patterns: [/\bHUGGING\s*FACE\b/, /\bHUGGINGFACE\b/] },
  { vendor: "ElevenLabs", category: "AI/LLM", patterns: [/\bELEVEN\s*LABS\b/, /\bELEVENLABS\b/] },

  // ---- Productivity (Google Workspace / M365 before GCP / Azure) ----
  { vendor: "Google Workspace", category: "Productivity", patterns: [/\bGOOGLE\s*(GSUITE|G SUITE|WORKSPACE)\b/, /\bGSUITE\b/, /\bGOOGLE WORKSPACE\b/] },
  { vendor: "Microsoft 365", category: "Productivity", patterns: [/\bMICROSOFT\s*(365|OFFICE)\b/, /\bMSFT\s*(365|OFFICE)\b/, /\bOFFICE\s*365\b/] },
  { vendor: "Figma", category: "Productivity", patterns: [/\bFIGMA\b/] },
  { vendor: "Slack", category: "Productivity", patterns: [/\bSLACK\b/] },
  { vendor: "Notion", category: "Productivity", patterns: [/\bNOTION\b/] },
  { vendor: "Zoom", category: "Productivity", patterns: [/\bZOOM\s*(US|VIDEO|COM|\.US)?\b/] },
  { vendor: "Dropbox", category: "Productivity", patterns: [/\bDROPBOX\b/] },
  { vendor: "Miro", category: "Productivity", patterns: [/\bMIRO\b/, /\bREALTIMEBOARD\b/] },
  { vendor: "Loom", category: "Productivity", patterns: [/\bLOOM\b/] },

  // ---- DevTools (GitHub before Microsoft/Azure) ----
  { vendor: "GitHub", category: "DevTools", patterns: [/\bGITHUB\b/] },
  { vendor: "Vercel", category: "DevTools", patterns: [/\bVERCEL\b/] },
  { vendor: "Atlassian", category: "DevTools", patterns: [/\bATLASSIAN\b/, /\bJIRA\b/, /\bCONFLUENCE\b/, /\bBITBUCKET\b/] },
  { vendor: "Linear", category: "DevTools", patterns: [/\bLINEAR\s*(APP|ORBIT|\.APP)?\b/] },
  { vendor: "Datadog", category: "DevTools", patterns: [/\bDATADOG\b/, /\bDATADOGHQ\b/] },
  { vendor: "Sentry", category: "DevTools", patterns: [/\bSENTRY\b/, /\bFUNCTIONAL SOFTWARE\b/] },
  { vendor: "Postman", category: "DevTools", patterns: [/\bPOSTMAN\b/] },
  { vendor: "Supabase", category: "DevTools", patterns: [/\bSUPABASE\b/] },

  // ---- Cloud ----
  { vendor: "AWS", category: "Cloud", patterns: [/\bAMAZON WEB SERVICES\b/, /\bAWS\b/, /\bAWS\s*EMEA\b/] },
  { vendor: "GCP", category: "Cloud", patterns: [/\bGOOGLE\s*\*?\s*CLOUD\b/, /\bGCP\b/, /\bGOOGLE CLOUD PLATFORM\b/] },
  { vendor: "Azure", category: "Cloud", patterns: [/\bAZURE\b/, /\bMICROSOFT\s*AZURE\b/] },
  { vendor: "DigitalOcean", category: "Cloud", patterns: [/\bDIGITAL\s*OCEAN\b/, /\bDIGITALOCEAN\b/] },
  { vendor: "Cloudflare", category: "Cloud", patterns: [/\bCLOUDFLARE\b/] },
  { vendor: "Heroku", category: "Cloud", patterns: [/\bHEROKU\b/] },
];

/**
 * Canonical cleaning applied before rule matching / cache lookup.
 * "OPENAI *CHATGPT SUBSCR  #1234 SAN FRANCISCO CA" -> "OPENAI CHATGPT SUBSCR SAN FRANCISCO CA"
 */
export function cleanMerchant(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/#\s*\d+/g, " ")
    .replace(/[*_|]/g, " ")
    .replace(/\b\d{6,}\b/g, " ") // long reference / phone numbers
    .replace(/\s+/g, " ")
    .trim();
}

export interface Resolution {
  vendor: string;
  category: Category;
  source: "rule" | "llm" | "unknown";
}

/** Rules-only lookup. Returns null for unrecognised merchants. */
export function matchVendorRule(raw: string): Resolution | null {
  const cleaned = cleanMerchant(raw);
  for (const rule of VENDOR_RULES) {
    if (rule.patterns.some((p) => p.test(cleaned))) {
      return { vendor: rule.vendor, category: rule.category, source: "rule" };
    }
  }
  return null;
}

/** Fallback display name for an unrecognised merchant: first 3 meaningful words, title-cased. */
export function fallbackVendorName(raw: string): string {
  const cleaned = cleanMerchant(raw)
    .replace(/\b(INC|LLC|LTD|CORP|CO|COM|WWW|PAYPAL|SQ|TST|POS|PURCHASE)\b/g, " ")
    .replace(/[^A-Z0-9 &.-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = cleaned.split(" ").filter(Boolean).slice(0, 3);
  if (words.length === 0) return "Unknown merchant";
  return words.map((w) => w.charAt(0) + w.slice(1).toLowerCase()).join(" ");
}

/** Cache key for unknown merchants: cleaned string with digits removed. */
export function merchantCacheKey(raw: string): string {
  return cleanMerchant(raw).replace(/\d+/g, "").replace(/\s+/g, " ").trim();
}
