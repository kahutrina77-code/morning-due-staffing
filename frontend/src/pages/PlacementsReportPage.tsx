import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { getPlacementsReport } from "../api/reports";
import { DownloadLink } from "../components/DownloadLink";
import { Metric } from "../components/Metric";
import { MonthPicker } from "../components/MonthPicker";
import { ReportTabs } from "../components/ReportTabs";
import { Button, ErrorNote } from "../components/ui";
import { useReportMonth } from "../hooks/useReportMonth";
import { reportCsvUrl } from "../api/reports";
import { ASSIGNMENT_STATUS_LABELS, ASSIGNMENT_STATUSES } from "../lib/assignments";
import { errorText } from "../lib/errors";
import { formatDate } from "../lib/format";
import {
  FACILITY_TYPE_LABELS,
  FACILITY_TYPES,
  POSTING_STATUS_LABELS,
  POSTING_STATUSES,
} from "../lib/labels";
import { monthLabel } from "../lib/months";

function Panel({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      {note && <p className="text-xs text-slate-500">{note}</p>}
      {children}
    </section>
  );
}

function CountRow({ label, value }: { label: string; value: number }) {
  return (
    <li className="flex items-center justify-between py-2 text-sm">
      <span className="text-slate-700">{label}</span>
      <span className="font-semibold text-slate-900">{value}</span>
    </li>
  );
}

export function PlacementsReportPage() {
  const { month, setMonth } = useReportMonth();

  const report = useQuery({
    queryKey: ["reports", "placements", month],
    queryFn: () => getPlacementsReport(month),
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
            <Metric label="Submitted" value={report.data.submitted} hint={monthLabel(month)} />
            <Metric label="Hired" value={report.data.hired} hint={monthLabel(month)} />
          </div>

          <Panel title="Hires by facility type">
            <ul className="divide-y divide-slate-100">
              {FACILITY_TYPES.map((type) => (
                <CountRow
                  key={type}
                  label={FACILITY_TYPE_LABELS[type]}
                  value={report.data.hires_by_facility_type[type]}
                />
              ))}
            </ul>
          </Panel>

          <Panel
            title="Postings right now"
            note="A snapshot as of today, not limited to the month."
          >
            <ul className="divide-y divide-slate-100">
              {POSTING_STATUSES.map((status) => (
                <CountRow
                  key={status}
                  label={POSTING_STATUS_LABELS[status]}
                  value={report.data.postings_by_status[status]}
                />
              ))}
            </ul>
          </Panel>

          <Panel title="Assignments right now" note="A snapshot as of today.">
            <ul className="divide-y divide-slate-100">
              {ASSIGNMENT_STATUSES.map((status) => (
                <CountRow
                  key={status}
                  label={ASSIGNMENT_STATUS_LABELS[status]}
                  value={report.data.assignments_by_status[status]}
                />
              ))}
            </ul>
          </Panel>

          <Panel title={`Hires in ${monthLabel(month)}`}>
            {report.data.hires.length === 0 ? (
              <p className="text-sm text-slate-600">No hires this month.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {report.data.hires.map((hire, index) => (
                  <li
                    key={`${hire.hired_on}|${hire.caregiver}|${hire.facility}|${index}`}
                    className="py-2 text-sm"
                  >
                    <p className="font-semibold text-slate-900">{hire.caregiver}</p>
                    <p className="text-slate-600">
                      {hire.facility} · {FACILITY_TYPE_LABELS[hire.facility_type]}
                    </p>
                    <p className="text-slate-500">{formatDate(hire.hired_on)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <DownloadLink href={reportCsvUrl("placements", month)}>Download hires (CSV)</DownloadLink>
        </>
      )}
    </div>
  );
}