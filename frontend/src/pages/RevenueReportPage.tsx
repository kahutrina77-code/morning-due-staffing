import { useQuery } from "@tanstack/react-query";
import { getRevenueReport, reportCsvUrl } from "../api/reports";
import { DownloadLink } from "../components/DownloadLink";
import { Metric } from "../components/Metric";
import { MonthPicker } from "../components/MonthPicker";
import { ReportTabs } from "../components/ReportTabs";
import { Button, ErrorNote } from "../components/ui";
import { useReportMonth } from "../hooks/useReportMonth";
import { errorText } from "../lib/errors";
import { PAYMENT_METHOD_LABELS } from "../lib/fees";
import { plural } from "../lib/format";
import { formatMoney } from "../lib/money";
import { monthLabel } from "../lib/months";

export function RevenueReportPage() {
  const { month, setMonth } = useReportMonth();

  const report = useQuery({
    queryKey: ["reports", "revenue", month],
    queryFn: () => getRevenueReport(month),
    staleTime: 0,
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Reports</h1>
      <ReportTabs month={month} />
      <MonthPicker value={month} onChange={setMonth} />

      {report.isPending ? (
        <p className="py-8 text-center text-slate-600">Loading...</p>
      ) : report.isError ? (
        <div className="space-y-3">
          <ErrorNote>{errorText(report.error, "Couldn't load the report.")}</ErrorNote>
          <Button variant="secondary" onClick={() => void report.refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Metric
              label={`Invoiced in ${monthLabel(month)}`}
              value={formatMoney(report.data.invoiced_total)}
              hint={plural(report.data.invoiced_count, "fee")}
            />
            <Metric
              label={`Collected in ${monthLabel(month)}`}
              value={formatMoney(report.data.collected_total)}
              hint={plural(report.data.payments_count, "payment")}
            />
            <Metric
              label="Outstanding now"
              value={formatMoney(report.data.outstanding_total)}
              hint={plural(report.data.outstanding_count, "fee")}
            />
            <Metric
              label="Overdue now"
              value={formatMoney(report.data.overdue_total)}
              hint={plural(report.data.overdue_count, "fee")}
            />
          </div>

          <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="text-lg font-semibold text-slate-900">Collected by method</h2>
            {report.data.collected_by_method.length === 0 ? (
              <p className="text-sm text-slate-600">No payments received this month.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {report.data.collected_by_method.map((row) => (
                  <li key={row.method} className="flex items-center justify-between py-2 text-sm">
                    <span className="text-slate-700">
                      {PAYMENT_METHOD_LABELS[row.method]} · {plural(row.count, "payment")}
                    </span>
                    <span className="font-semibold text-slate-900">{formatMoney(row.total)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <p className="text-xs text-slate-500">
            Invoiced counts fees by their invoice date. Collected counts payments by the date they
            were received, leaving out voided ones. Outstanding and overdue are as of today,
            whatever month is shown.
          </p>

          <DownloadLink href={reportCsvUrl("revenue", month)}>Download payments (CSV)</DownloadLink>
        </>
      )}
    </div>
  );
}