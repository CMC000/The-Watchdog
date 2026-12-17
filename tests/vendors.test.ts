import { describe, expect, it } from "vitest";
import { matchVendorRule, VENDOR_RULES, fallbackVendorName } from "@/lib/vendors";

describe("merchant normalization", () => {
  it.each([
    ["OPENAI *CHATGPT SUB", "OpenAI"],
    ["OPENAI API", "OpenAI"],
    ["OPENAI API 4155551234", "OpenAI"],
    ["AMAZON WEB SERVICES AWS.AMAZON.CO WA", "AWS"],
    ["AWS EMEA", "AWS"],
    ["GOOGLE *CLOUD 7HJ2K9", "GCP"],
    ["GOOGLE *GSUITE_acme.io", "Google Workspace"],
    ["FIGMA *MONTHLY", "Figma"],
    ["NOTION LABS INC", "Notion"],
    ["NOTION.SO PLUS", "Notion"],
    ["SLACK T03ABCD1 DUBLIN", "Slack"],
    ["GITHUB, INC.", "GitHub"],
    ["ANTHROPIC, PBC", "Anthropic"],
    ["VERCEL INC. #8812", "Vercel"],
    ["ZOOM.US 888-799-9666", "Zoom"],
    ["ELEVENLABS.IO", "ElevenLabs"],
    ["DATADOG INC DATADOGHQ.COM", "Datadog"],
  ])("%s -> %s", (raw, vendor) => {
    expect(matchVendorRule(raw)?.vendor).toBe(vendor);
  });

  it("does not match non-SaaS merchants", () => {
    for (const raw of ["UBER *TRIP", "AMZN MKTP US*2K4LZ1", "AMAZON.COM", "ZOOMINFO TECH", "CURSOR AI POWERED IDE"]) {
      expect(matchVendorRule(raw)).toBeNull();
    }
  });

  it("covers 30 vendors", () => {
    expect(VENDOR_RULES.length).toBe(30);
  });

  it("builds a readable fallback name", () => {
    expect(fallbackVendorName("CURSOR AI POWERED IDE #123")).toBe("Cursor Ai Powered");
  });
});
