import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import {
  createAssignment,
  updateAssignment,
  type Assignment,
  type AssignmentInput,
  type Shift,
} from "../api/assignments";
import { SHIFT_LABELS, SHIFTS } from "../lib/assignments";
import { errorText } from "../lib/errors";
import { checkPayRate } from "../lib/money";
import { Textarea } from "./Textarea";
import { Button, ErrorNote, Field, LinkButton, Select } from "./ui";

type Values = Omit<AssignmentInput, "posting_id">;

interface Props {
  postingId: string;
  caregiverName: string;
  facilityName: string;
  existing?: Assignment;
}

export function AssignmentForm({ postingId, caregiverName, facilityName, existing }: Props) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [startDate, setStartDate] = useState(existing?.start_date ?? "");
  const [endDate, setEndDate] = useState(existing?.end_date ?? "");
  const [shift, setShift] = useState<Shift>(existing?.shift ?? "day");
  const [payRate, setPayRate] = useState(existing ? String(existing.pay_rate) : "");
  const [schedule, setSchedule] = useState(existing?.schedule ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [problem, setProblem] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (values: Values) =>
      existing
        ? updateAssignment(existing.id, values)
        : createAssignment({ posting_id: postingId, ...values }),
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: ["assignments"] });
      navigate(`/assignments/${saved.id}`, { replace: true });
    },
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const rateProblem = checkPayRate(payRate);
    if (rateProblem) return setProblem(rateProblem);
    if (endDate && endDate < startDate) {
      return setProblem("The end date can't be before the start date.");
    }
    setProblem(null);
    mutation.mutate({
      start_date: startDate,
      end_date: endDate || null,
      shift,
      pay_rate: payRate.trim(),
      schedule: schedule.trim() || null,
      notes: notes.trim() || null,
    });
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {existing ? "Edit assignment" : "New assignment"}
        </h1>
        <p className="text-slate-600">
          {caregiverName} at {facilityName}
        </p>
      </div>

      <form
        onSubmit={onSubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <Field
          id="start_date"
          label="Start date"
          type="date"
          required
          value={startDate}
          onChange={(event) => setStartDate(event.target.value)}
        />
        <Field
          id="end_date"
          label="End date (optional)"
          type="date"
          value={endDate}
          onChange={(event) => setEndDate(event.target.value)}
        />
        <Select
          id="shift"
          label="Shift"
          value={shift}
          onChange={(event) => setShift(event.target.value as Shift)}
        >
          {SHIFTS.map((value) => (
            <option key={value} value={value}>
              {SHIFT_LABELS[value]}
            </option>
          ))}
        </Select>
        <Field
          id="pay_rate"
          label="Pay rate ($ per hour)"
          inputMode="decimal"
          autoComplete="off"
          required
          placeholder="22.50"
          value={payRate}
          onChange={(event) => setPayRate(event.target.value)}
        />
        <Field
          id="schedule"
          label="Schedule (optional)"
          autoComplete="off"
          maxLength={300}
          placeholder="Mon-Fri 10pm-6am"
          value={schedule}
          onChange={(event) => setSchedule(event.target.value)}
        />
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
          {existing ? "Save changes" : "Create assignment"}
        </Button>
        <LinkButton
          to={existing ? `/assignments/${existing.id}` : "/postings"}
          variant="secondary"
          fullWidth
        >
          {existing ? "Cancel" : "Skip for now"}
        </LinkButton>
      </form>
    </div>
  );
}