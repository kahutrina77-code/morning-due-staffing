import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { voidPayment, type Payment } from "../api/fees";
import { errorText } from "../lib/errors";
import { PAYMENT_METHOD_LABELS } from "../lib/fees";
import { formatDate, formatDateTime } from "../lib/format";
import { formatMoney } from "../lib/money";
import { Badge } from "./Badge";
import { Textarea } from "./Textarea";
import { Button, ErrorNote } from "./ui";

export function PaymentRow({ payment, feeId }: { payment: Payment; feeId: string }) {
  const queryClient = useQueryClient();
  const [voiding, setVoiding] = useState(false);
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => voidPayment(feeId, payment.id, reason.trim()),
    onSuccess: async () => {
      setVoiding(false);
      setReason("");
      await queryClient.invalidateQueries({ queryKey: ["fees"] });
    },
  });

  function onVoid() {
    if (reason.trim().length < 3) return setProblem("Give a reason of at least 3 characters.");
    setProblem(null);
    mutation.mutate();
  }

  return (
    <div
      className={`rounded-xl border border-slate-200 bg-white p-4 ${payment.voided ? "opacity-70" : ""}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p
            className={`font-semibold text-slate-900 ${payment.voided ? "line-through" : ""}`}
          >
            {formatMoney(payment.amount)}
          </p>
          <p className="text-sm text-slate-600">
            {formatDate(payment.paid_on)} · {PAYMENT_METHOD_LABELS[payment.method]}
            {payment.reference ? ` · ${payment.reference}` : ""}
          </p>
          {payment.notes && <p className="text-sm text-slate-700">{payment.notes}</p>}
        </div>
        {payment.voided && <Badge tone="red">Voided</Badge>}
      </div>

      {payment.voided && (
        <p className="mt-2 text-sm text-slate-700">
          Voided{payment.voided_at ? ` ${formatDateTime(payment.voided_at)}` : ""}:{" "}
          {payment.void_reason}
        </p>
      )}

      {!payment.voided && !voiding && (
        <div className="mt-3">
          <Button variant="secondary" onClick={() => setVoiding(true)}>
            Void this payment
          </Button>
        </div>
      )}

      {voiding && (
        <div className="mt-3 space-y-3">
          <Textarea
            id={`void-${payment.id}`}
            label="Why is this payment being voided?"
            maxLength={300}
            placeholder="Check bounced"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          {problem && <ErrorNote>{problem}</ErrorNote>}
          {mutation.isError && <ErrorNote>{errorText(mutation.error)}</ErrorNote>}
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              disabled={mutation.isPending}
              onClick={() => {
                setVoiding(false);
                setProblem(null);
              }}
            >
              Keep it
            </Button>
            <Button loading={mutation.isPending} onClick={onVoid}>
              Void payment
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}