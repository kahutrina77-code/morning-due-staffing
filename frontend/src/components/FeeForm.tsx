import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { createFee, updateFee, type Fee, type FeeInput } from "../api/fees";
import { errorText } from "../lib/errors";
import { checkAmount } from "../lib/money";
import { Textarea } from "./Textarea";
import { Button, ErrorNote, Field, LinkButton } from "./ui";

type Values = Omit<FeeInput, "posting_id">;

interface Props {
  postingId: string;
  caregiverName: string;
  facilityName: string;
  existing?: Fee;
}

export function FeeForm({ postingId, caregiverName, facilityName, existing }: Props) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [amount, setAmount] = useState(existing ? String(existing.agreed_amount) : "");
  const [invoicedOn, setInvoicedOn] = useState(existing?.invoiced_on ?? "");
  const [dueDate, setDueDate] = useState(existing?.due_date ?? "");
  const [followupDue, setFollowupDue] = useState(existing?.followup_due ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [problem, setProblem] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (values: Values) =>
      existing ? updateFee(existing.id, values) : createFee({ posting_id: postingId, ...values }),
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: ["fees"] });
      navigate(`/fees/${saved.id}`, { replace: true });
    },
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amountProblem = checkAmount(amount, "fee");
    if (amountProblem) return setProblem(amountProblem);
    setProblem(null);
    mutation.mutate({
      agreed_amount: amount.trim(),
      invoiced_on: invoicedOn || null,
      due_date: dueDate || null,
      followup_due: followupDue || null,
      notes: notes.trim() || null,
    });
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {existing ? "Edit fee" : "Record a fee"}
        </h1>
        <p className="text-slate-600">
          {caregiverName} at {facilityName}
        </p>
      </div>

      <form
        onSubmit={onSubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div>
          <Field
            id="amount"
            label="Agreed fee ($)"
            inputMode="decimal"
            autoComplete="off"
            required
            placeholder="1500.00"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
          <p className="mt-1 text-xs text-slate-500">
            The amount you agreed with this facility for this placement.
          </p>
        </div>
        <Field
          id="invoiced_on"
          label="Invoice date (optional)"
          type="date"
          value={invoicedOn}
          onChange={(event) => setInvoicedOn(event.target.value)}
        />
        <Field
          id="due_date"
          label="Payment due date (optional)"
          type="date"
          value={dueDate}
          onChange={(event) => setDueDate(event.target.value)}
        />
        <div>
          <Field
            id="followup_due"
            label="Follow up on (optional)"
            type="date"
            value={followupDue}
            onChange={(event) => setFollowupDue(event.target.value)}
          />
          <p className="mt-1 text-xs text-slate-500">
            Unpaid fees appear in "follow-ups due" from this date.
          </p>
        </div>
        <Textarea
          id="notes"
          label="Notes (optional)"
          maxLength={1000}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />

        {problem && <ErrorNote>{problem}</ErrorNote>}
        {mutation.isError && <ErrorNote>{errorText(mutation.error)}</ErrorNote>}

        <Button type="submit" loading={mutation.isPending}>
          {existing ? "Save changes" : "Save fee"}
        </Button>
        <LinkButton
          to={existing ? `/fees/${existing.id}` : "/fees/new"}
          variant="secondary"
          fullWidth
        >
          Cancel
        </LinkButton>
      </form>
    </div>
  );
}