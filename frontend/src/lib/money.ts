const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** The API sends decimals as strings, so accept both. */
export function formatMoney(value: string | number): string {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? usd.format(number) : String(value);
}

export function formatPayRate(value: string | number): string {
  return `${formatMoney(value)}/hr`;
}

/** Mirrors the server's pay-rate rules: dollars and cents, more than 0, at most $500. */
export function checkPayRate(text: string): string | null {
  const trimmed = text.trim();
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(trimmed)) {
    return "Enter the hourly rate in dollars, like 22.50.";
  }
  const amount = Number(trimmed);
  if (amount <= 0) return "The pay rate must be more than zero.";
  if (amount > 500) return "That pay rate looks too high. The maximum is $500 per hour.";
  return null;
}

/** Dollars and cents, more than zero, up to 999,999.99, matching the server's limits. */
export function checkAmount(text: string, what = "amount"): string | null {
  const trimmed = text.trim();
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(trimmed)) {
    return `Enter the ${what} in dollars, like 1500.00.`;
  }
  if (Number(trimmed) <= 0) return `The ${what} must be more than zero.`;
  return null;
}

/** Whole cents, so amounts can be compared exactly. */
export function toCents(value: string | number): number {
  return Math.round(Number(value) * 100);
}