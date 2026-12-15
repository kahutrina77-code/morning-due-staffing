import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router";
import { getDocument, updateDocument } from "../api/documents";
import type { DocumentItem, DocumentType } from "../api/types";
import { Button, ErrorNote, Field, LinkButton, Select } from "../components/ui";
import { DOCUMENT_TYPES } from "../lib/documentTypes";
import { errorText } from "../lib/errors";
import { DOCUMENT_TYPE_LABELS } from "../lib/labels";

function EditForm({ existing }: { existing: DocumentItem }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [docType, setDocType] = useState<DocumentType>(existing.doc_type);
  const [label, setLabel] = useState(existing.label ?? "");
  const [issuedOn, setIssuedOn] = useState(existing.issued_on ?? "");
  const [expiresOn, setExpiresOn] = useState(existing.expires_on ?? "");
  const [problem, setProblem] = useState<string | null>(null);

  const back = `/caregivers/${existing.caregiver_id}`;

  const mutation = useMutation({
    mutationFn: () =>
      updateDocument(existing.id, {
        doc_type: docType,
        label: label.trim() || null,
        issued_on: issuedOn || null,
        expires_on: expiresOn || null,
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["caregivers"] }),
        queryClient.invalidateQueries({ queryKey: ["documents"] }),
      ]);
      navigate(back, { replace: true });
    },
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (issuedOn && expiresOn && expiresOn < issuedOn) {
      return setProblem("The expiry date can't be before the issue date.");
    }
    setProblem(null);
    mutation.mutate();
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Edit document</h1>
        <p className="truncate text-sm text-slate-600">{existing.original_filename}</p>
      </div>

      <form
        onSubmit={onSubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <Select
          id="doc_type"
          label="Type"
          value={docType}
          onChange={(event) => setDocType(event.target.value as DocumentType)}
        >
          {DOCUMENT_TYPES.map((value) => (
            <option key={value} value={value}>
              {DOCUMENT_TYPE_LABELS[value]}
            </option>
          ))}
        </Select>
        <Field
          id="label"
          label="Label (optional)"
          autoComplete="off"
          maxLength={120}
          value={label}
          onChange={(event) => setLabel(event.target.value)}
        />
        <Field
          id="issued_on"
          label="Issue date (optional)"
          type="date"
          value={issuedOn}
          onChange={(event) => setIssuedOn(event.target.value)}
        />
        <Field
          id="expires_on"
          label="Expiry date (optional)"
          type="date"
          value={expiresOn}
          onChange={(event) => setExpiresOn(event.target.value)}
        />
        <p className="text-xs text-slate-500">
          To replace the file itself, upload the new document and archive this one.
        </p>

        {problem && <ErrorNote>{problem}</ErrorNote>}
        {mutation.isError && <ErrorNote>{errorText(mutation.error)}</ErrorNote>}

        <Button type="submit" loading={mutation.isPending}>
          Save changes
        </Button>
        <LinkButton to={back} variant="secondary" fullWidth>
          Cancel
        </LinkButton>
      </form>
    </div>
  );
}

export function DocumentEditPage() {
  const { id = "" } = useParams();

  const document = useQuery({
    queryKey: ["documents", "detail", id],
    queryFn: () => getDocument(id),
  });

  if (document.isPending) {
    return <p className="py-8 text-center text-slate-600">Loading...</p>;
  }
  if (document.isError) {
    return <ErrorNote>{errorText(document.error, "Couldn't load this document.")}</ErrorNote>;
  }

  return <EditForm key={id} existing={document.data} />;
}