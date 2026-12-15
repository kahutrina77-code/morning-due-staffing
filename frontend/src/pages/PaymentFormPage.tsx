import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router";
import { addPayment, getFee, type Fee, type PaymentInput, type PaymentMethod } from "../api/fees";
import { Textarea } from "../components/Textarea";
import { Button, ErrorNote, Field, LinkButton, Select } from "../components/ui";
import { errorText } from "../lib/errors";
import { PAYMENT_METHOD_LABELS, PAYMENT_METHODS } from "../lib/fees";
import { checkAmount, formatMoney, toCents } from "../lib/money";
import { todayPacific } from "../lib/time";

function PaymentForm({ fee }: { fee: Fee }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const today = todayPacific();

  const [amount, setAmount] = useState("");
  const [paidOn, setPaidOn] = useState(today);
  const [method, setMethod] = useState<PaymentMethod>("check");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (input: PaymentInput) => addPayment(fee.id, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["fees"] });
      navigate(`/fees/${fee.id}`, { replace: true });
    },
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amountProblem = checkAmount(amount, "payment");
    if (amountProblem) return setProblem(amountProblem);
    if (toCents(amount) > toCents(fee.balance)) {
      return setProblem(`That's more than the remaining balance of ${formatMoney(fee.balance)}.`);
    }
    if (!paidOn) return setProblem("Choose the date the payment was received.");
    if (paidOn > today) return setProblem("The payment date can't be in the future.");
    setProblem(null);
    mutation.mutate({
      amount: amount.trim(),
      paid_on: paidOn,
      method,
      reference: reference.trim() || null,
      notes: notes.trim() || null,
    });
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="space-y-1">
        <Link to={`/fees/${fee.id}`} className="text-sm font-medium text-teal-700">
          ← Fee
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Record a payment</h1>
        <p className="text-slate-600">
          {fee.posting.caregiver.full_name} at {fee.posting.facility.name}
        </p>
        <p className="text-sm font-medium text-slate-900">
          Remaining balance: {formatMoney(fee.balance)}
        </p>
      </div>

      <form
        onSubmit={onSubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div className="space-y-1">
          <Field
            id="amount"
            label="Amount received ($)"
            inputMode="decimal"
            autoComplete="off"
            required
            placeholder="500.00"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
          <button
            type="button"
            onClick={() => setAmount(Number(fee.balance).toFixed(2))}
            className="text-sm font-semibold text-teal-700 underline"
          >
            Use the full balance
          </button>
        </div>
        <Field
          id="paid_on"
          label="Date received"
          type="date"
          required
          max={today}
          value={paidOn}
          onChange={(event) => setPaidOn(event.target.value)}
        />
        <Select
          id="method"
          label="Paid by"
          value={method}
          onChange={(event) => setMethod(event.target.value as PaymentMethod)}
        >
          {PAYMENT_METHODS.map((value) => (
            <option key={value} value={value}>
              {PAYMENT_METHOD_LABELS[value]}
            </option>
          ))}
        </Select>
        <Field
          id="reference"
          label="Check number or reference (optional)"
          autoComplete="off"
          maxLength={100}
          value={reference}
          onChange={(event) => setReference(event.target.value)}
        />
        <Textarea
          id="notes"
          label="Notes (optional)"
          maxLength={500}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />

        {problem && <ErrorNote>{problem}</ErrorNote>}
        {mutation.isError && <ErrorNote>{errorText(mutation.error)}</ErrorNote>}

        <Button type="submit" loading={mutation.isPending}>
          Save payment
        </Button>
        <LinkButton to={`/fees/${fee.id}`} variant="secondary" fullWidth>
          Cancel
        </LinkButton>
      </form>
    </div>
  );
}

export function PaymentFormPage() {
  const { id = "" } = useParams();

  const fee = useQuery({ queryKey: ["fees", "detail", id], queryFn: () => getFee(id) });

  if (fee.isPending) {
    return <p className="py-8 text-center text-slate-600">Loading...</p>;
  }
  if (fee.isError) {
    return <ErrorNote>{errorText(fee.error, "Couldn't load this fee.")}</ErrorNote>;
  }

  const item = fee.data;
  if (item.waived || toCents(item.balance) <= 0) {
    return (
      <div className="space-y-4">
        <p className="text-slate-600">
          {item.waived
            ? "This fee is waived, so it can't take payments. Remove the waiver first."
            : "This fee is fully paid."}
        </p>
        <LinkButton to={`/fees/${item.id}`} variant="secondary">
          Back to the fee
        </LinkButton>
      </div>
    );
  }

  return <PaymentForm key={item.id} fee={item} />;
}