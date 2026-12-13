const BUSINESS_TZ = "America/Los_Angeles";

export function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits.length !== 10) return value;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

/** A calendar date such as "2026-12-15", shown without any timezone shift. */
export function formatDate(value: string | null): string {
  if (!value) return "—";
  const parts = value.slice(0, 10).split("-").map(Number) as [number, number, number];
  const [year, month, day] = parts;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

/** A timestamp such as "2026-12-15T02:30:00Z", shown in the agency's timezone. */
export function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: BUSINESS_TZ,
  }).format(new Date(value));
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}