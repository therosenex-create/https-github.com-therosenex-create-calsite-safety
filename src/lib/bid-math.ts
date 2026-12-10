// Bid sheet arithmetic. Integer cents throughout so totals match what an agency bid form shows.

export type BidMathItem = {
  itemNo: string;
  description: string;
  unit: string;
  quantity: number;
  unitPriceCents: number;
  kind: "BASE" | "ALLOWANCE" | "ALTERNATE";
};

export type BidStep = { label: string; formula: string; cents: number };

export function extensionCents(quantity: number, unitPriceCents: number) {
  return Math.round(quantity * unitPriceCents);
}

export function formatMoney(cents: number | null | undefined) {
  if (cents === null || cents === undefined) return "—";
  const sign = cents < 0 ? "-" : "";
  const value = Math.abs(cents) / 100;
  return `${sign}$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatQuantity(quantity: number) {
  return quantity.toLocaleString("en-US", { maximumFractionDigits: 3 });
}

export function computeBidTotals(items: BidMathItem[], contingencyPercent: number, contingencyInBid: boolean) {
  const base = items.filter((item) => item.kind === "BASE");
  const allowances = items.filter((item) => item.kind === "ALLOWANCE");
  const alternates = items.filter((item) => item.kind === "ALTERNATE");
  const sum = (rows: BidMathItem[]) => rows.reduce((total, row) => total + extensionCents(row.quantity, row.unitPriceCents), 0);
  const baseCents = sum(base);
  const allowanceCents = sum(allowances);
  const contingencyCents = Math.round((baseCents * Math.max(0, contingencyPercent)) / 100);
  const totalBaseBidCents = baseCents + allowanceCents + (contingencyInBid ? contingencyCents : 0);
  const steps: BidStep[] = [
    {
      label: "A. Base bid items",
      formula: base.length ? base.map((row) => `${row.itemNo}: ${formatQuantity(row.quantity)} ${row.unit} × ${formatMoney(row.unitPriceCents)}`).join(" + ") : "no items",
      cents: baseCents,
    },
    {
      label: "B. Agency allowances",
      formula: allowances.length ? allowances.map((row) => `${row.itemNo}: ${formatMoney(extensionCents(row.quantity, row.unitPriceCents))}`).join(" + ") : "none",
      cents: allowanceCents,
    },
    {
      label: contingencyInBid ? "C. Contingency (on bid form)" : "C. Contingency reserve (internal, not on bid form)",
      formula: `A × ${contingencyPercent}%`,
      cents: contingencyCents,
    },
    {
      label: "Total base bid",
      formula: contingencyInBid ? "A + B + C" : "A + B",
      cents: totalBaseBidCents,
    },
  ];
  const alternateTotals = alternates.map((row) => ({
    itemNo: row.itemNo,
    description: row.description,
    cents: extensionCents(row.quantity, row.unitPriceCents),
  }));
  return { baseCents, allowanceCents, contingencyCents, totalBaseBidCents, alternateTotals, steps };
}

export function varianceFromEstimate(totalCents: number, engineerEstimateCents: number | null | undefined) {
  if (!engineerEstimateCents) return null;
  return Math.round(((totalCents - engineerEstimateCents) / engineerEstimateCents) * 1000) / 10;
}

// Parses "1,250.50" or "$1,250.50" into cents. Returns null for blank input.
export function dollarsToCents(value: string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const cleaned = value.replace(/[$,\s]/g, "");
  if (!cleaned) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return Number.NaN;
  return Math.round(Number(cleaned) * 100);
}
