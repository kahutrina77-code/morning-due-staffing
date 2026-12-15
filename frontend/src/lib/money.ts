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