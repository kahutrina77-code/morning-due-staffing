import { todayPacific } from "./time";

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const FIRST_YEAR = 2024;

/** The current month in the agency's timezone, as "YYYY-MM". */
export function currentMonth(now: Date = new Date()): string {
  return todayPacific(now).slice(0, 7);
}

/** The same format the API accepts for ?month=. */
export function isValidMonth(value: string | null): value is string {
  return value !== null && /^20\d{2}-(0[1-9]|1[0-2])$/.test(value);
}

export function splitMonth(month: string): { year: number; month: number } {
  const [year = "", mon = ""] = month.split("-");
  return { year: Number(year), month: Number(mon) };
}

export function joinMonth(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function monthLabel(month: string): string {
  const parts = splitMonth(month);
  return `${MONTH_NAMES[parts.month - 1] ?? month} ${parts.year}`;
}

export function yearOptions(now: Date = new Date()): number[] {
  const last = Number(currentMonth(now).slice(0, 4));
  const years: number[] = [];
  for (let year = FIRST_YEAR; year <= last; year += 1) years.push(year);
  return years;
}