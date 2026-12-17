import { describe, expect, it } from "vitest";
import { parseCsv, parseDate, CsvMappingError } from "@/lib/csv";
import { parseAmountToCents } from "@/lib/money";

describe("amount parsing", () => {
  it.each([
    ["$1,234.56", 123456],
    ["(45.00)", -4500],
    ["-12.5", -1250],
    ["USD 9.99", 999],
    ["0.005", 1],
    ["abc", null],
  ])("%s", (raw, cents) => expect(parseAmountToCents(raw)).toBe(cents));
});

describe("date parsing", () => {
  it.each([
    ["2026-03-04", "2026-03-04"],
    ["2026-03-04 13:22:01", "2026-03-04"],
    ["2026-03-04T13:22:01Z", "2026-03-04"],
    ["3/4/2026", "2026-03-04"],
    ["03/04/26", "2026-03-04"],
    ["04 Mar 2026", "2026-03-04"],
    ["Mar 4, 2026", "2026-03-04"],
    ["13/45/2026", null],
  ])("%s", (raw, iso) => expect(parseDate(raw)).toBe(iso));
});

describe("CSV header mapping", () => {
  it("Brex-style", () => {
    const r = parseCsv(`Posted Date,Description,Amount,Card Holder\n2026-01-03,FIGMA *MONTHLY,45.00,Priya Patel\n2026-01-04,REFUND FIGMA,-15.00,Priya Patel`);
    expect(r.mapping).toMatchObject({ date: "Posted Date", merchant: "Description", amount: "Amount", cardholder: "Card Holder" });
    expect(r.rows).toHaveLength(1);
    expect(r.creditsSkipped).toBe(1);
  });

  it("Ramp-style", () => {
    const r = parseCsv(`Transaction Date,Merchant Name,Amount (USD),User,Category\n01/05/2026,OPENAI API,"$1,200.00",Alex Kim,Software`);
    expect(r.mapping).toMatchObject({ date: "Transaction Date", merchant: "Merchant Name", amount: "Amount (USD)", cardholder: "User" });
    expect(r.rows[0]).toEqual({ date: "2026-01-05", rawMerchant: "OPENAI API", amountCents: 120000, cardholder: "Alex Kim" });
  });

  it("Stripe-style (no cardholder)", () => {
    const r = parseCsv(`id,Created (UTC),Amount,Description,Status\nch_1,2026-02-01 10:00:00,20.00,OPENAI *CHATGPT SUB,Paid`);
    expect(r.mapping.date).toBe("Created (UTC)");
    expect(r.rows[0].cardholder).toBe("Unknown");
  });

  it("bank-style Debit/Credit columns", () => {
    const r = parseCsv(`Date,Payee,Debit,Credit,Name on Card\n2026-01-01,SLACK,105.00,,Sam Rivera\n2026-01-02,PAYMENT THANK YOU,,5000.00,Sam Rivera`);
    expect(r.mapping).toMatchObject({ merchant: "Payee", debit: "Debit", credit: "Credit", cardholder: "Name on Card" });
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0].amountCents).toBe(10500);
  });

  it("flips sign when charges are exported as negatives", () => {
    const r = parseCsv(`Date,Merchant,Amount\n2026-01-01,SLACK,-105.00\n2026-01-02,FIGMA,-45.00\n2026-01-03,REFUND,10.00`);
    expect(r.rows.map((x) => x.amountCents)).toEqual([10500, 4500]);
    expect(r.creditsSkipped).toBe(1);
  });

  it("throws a helpful error when required columns are missing", () => {
    expect(() => parseCsv(`Foo,Bar\n1,2`)).toThrow(CsvMappingError);
  });

  it("rejects bad rows with line numbers", () => {
    const r = parseCsv(`Date,Merchant,Amount\nnot-a-date,SLACK,10\n2026-01-01,,10\n2026-01-01,SLACK,10`);
    expect(r.rows).toHaveLength(1);
    expect(r.rejected.map((x) => x.line)).toEqual([2, 3]);
  });
});
