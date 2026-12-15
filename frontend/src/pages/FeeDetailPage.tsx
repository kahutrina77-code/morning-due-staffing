import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import { ApiError } from "../api/client";
import { getFee, listPayments, updateFee } from "../api/fees";
import { Badge } from "../components/Badge";
import { FeeStatusBadge } from "../components/FeeBadge";
import { Metric } from "../components/Metric";
import { PaymentRow } from "../components/PaymentRow";
import { Button, ErrorNote, LinkButton } from "../components/ui";
import { errorText } from "../lib/errors";
import { formatDate } from "../lib/format";
import { formatMoney, toCents } from "../lib/money";

export function FeeDetailPage() {
  const { id = "" } = useParams();
  const queryClient = useQueryClient();

  const fee = useQuery({ queryKey: ["fees", "detail", id], queryFn: () => getFee(id) });
  const payments = useQuery({
    queryKey: ["fees", "payments", id],
    queryFn: () => listPayments(id),
    enabled: fee.isSuccess,
  });

  const waive = useMutation({
    mutationFn: (waived: boolean) => updateFee(id, { waived }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["fees"] }),
  });

  if (fee.isPending) {
    return <p className="py-8 text-center text-slate-600">Loading...</p>;
  }

  if (fee.isError) {
    const missing = fee.error instanceof ApiError && fee.error.status === 404;
    return (
      <div className="space-y-4">
        <ErrorNote>
          {missing ? "That fee doesn't exist." : errorText(fee.error, "Couldn't load this fee.")}
        </ErrorNote>
        <LinkButton to="/fees" variant="secondary">
          Back to fees
        </LinkButton>
      </div>
    );
  }

  const item = fee.data;
  const canPay = !item.waived && toCents(item.balance) > 0;

  function onWaive() {
    const question = item.waived
      ? "Remove the waiver? The fee will be owed again."
      : `Waive this fee? ${item.posting.facility.name} will no longer owe it.`;
    if (window.confirm(question)) waive.mutate(!item.waived);
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <Link to="/fees" className="text-sm font-medium text-teal-700">
          ← Fees
        </Link>

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <Link
              to={`/caregivers/${item.posting.caregiver.id}`}
              className="block truncate text-2xl font-bold tracking-tight text-teal-700"
            >
              {item.posting.caregiver.full_name}
            </Link>
            <Link
              to={`/facilities/${item.posting.facility.id}`}
              className="block truncate font-medium text-teal-700"
            >
              {item.posting.facility.name}
            </Link>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <FeeStatusBadge status={item.payment_status} />
            {item.is_overdue && <Badge tone="red">Overdue</Badge>}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <Metric label="Agreed" value={formatMoney(item.agreed_amount)} />
          <Metric label="Paid" value={formatMoney(item.amount_paid)} />
          <Metric label="Owed" value={formatMoney(item.balance)} />
        </div>

        <dl className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
          <div>
            <dt className="text-slate-500">Invoice date</dt>
            <dd className="font-medium text-slate-900">{formatDate(item.invoiced_on)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Payment due</dt>
            <dd className="font-medium text-slate-900">{formatDate(item.due_date)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Follow up on</dt>
            <dd className="font-medium text-slate-900">{formatDate(item.followup_due)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Notes</dt>
            <dd className="font-medium text-slate-900">{item.notes ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Placement</dt>
            <dd>
              <Link
                to={`/postings/${item.posting.id}/assignment`}
                className="font-medium text-teal-700 underline"
              >
                Assignment details
              </Link>
            </dd>
          </div>
        </dl>

        {waive.isError && <ErrorNote>{errorText(waive.error)}</ErrorNote>}

        <div className="grid grid-cols-2 gap-3">
          {canPay && (
            <LinkButton to={`/fees/${item.id}/payments/new`} fullWidth>
              Record payment
            </LinkButton>
          )}
          <LinkButton to={`/fees/${item.id}/edit`} variant="secondary" fullWidth>
            Edit
          </LinkButton>
          <Button variant="secondary" loading={waive.isPending} onClick={onWaive}>
            {item.waived ? "Remove waiver" : "Waive fee"}
          </Button>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">Payments</h2>
        {payments.isPending ? (
          <p className="text-sm text-slate-600">Loading...</p>
        ) : payments.isError ? (
          <ErrorNote>{errorText(payments.error, "Couldn't load the payments.")}</ErrorNote>
        ) : payments.data.length === 0 ? (
          <p className="text-sm text-slate-600">No payments recorded yet.</p>
        ) : (
          <ul className="space-y-3">
            {payments.data.map((payment) => (
              <li key={payment.id}>
                <PaymentRow payment={payment} feeId={item.id} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}