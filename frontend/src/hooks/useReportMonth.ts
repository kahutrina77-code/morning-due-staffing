import { useSearchParams } from "react-router";
import { currentMonth, isValidMonth } from "../lib/months";

/** The month a report shows, kept in the address bar so it survives a reload. */
export function useReportMonth() {
  const [params, setParams] = useSearchParams();
  const raw = params.get("month");
  const month = isValidMonth(raw) ? raw : currentMonth();

  function setMonth(next: string) {
    setParams({ month: next }, { replace: true });
  }

  return { month, setMonth };
}