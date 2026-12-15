import { useState, type ChangeEvent, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router";
import { getCaregiver } from "../api/caregivers";
import { checkUpload, uploadDocument, type DocumentFields } from "../api/documents";
import type { Caregiver, DocumentType } from "../api/types";
import { Button, ErrorNote, Field, LinkButton, Select } from "../components/ui";
import { DOCUMENT_TYPES } from "../lib/documentTypes";
import { errorText } from "../lib/errors";
import { formatBytes } from "../lib/files";
import { DOCUMENT_TYPE_LABELS } from "../lib/labels";

function UploadForm({ caregiver }: { caregiver: Caregiver }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [file, setFile] = useState<File | null>(null);
  const [docType, setDocType] = useState<DocumentType>("certification");
  const [label, setLabel] = useState("");
  const [issuedOn, setIssuedOn] = useState("");
  const [expiresOn, setExpiresOn] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (variables: { file: File; fields: DocumentFields }) =>
      uploadDocument(caregiver.id, variables.fields, variables.file),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["caregivers"] }),
        queryClient.invalidateQueries({ queryKey: ["documents"] }),
      ]);
      navigate(`/caregivers/${caregiver.id}`, { replace: true });
    },
  });

  function onFile(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0] ?? null;
    setFile(picked);
    setProblem(picked ? checkUpload(picked) : null);
    mutation.reset();
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return setProblem("Choose a file first.");
    const fileProblem = checkUpload(file);
    if (fileProblem) return setProblem(fileProblem);
    if (issuedOn && expiresOn && expiresOn < issuedOn) {
      return setProblem("The expiry date can't be before the issue date.");
    }
    setProblem(null);
    mutation.mutate({
      file,
      fields: {
        doc_type: docType,
        label: label.trim() || null,
        issued_on: issuedOn || null,
        expires_on: expiresOn || null,
      },
    });
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="space-y-1">
        <Link to={`/caregivers/${caregiver.id}`} className="text-sm font-medium text-teal-700">
          ← {caregiver.full_name}
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Add a document</h1>
      </div>

      <form
        onSubmit={onSubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div>
          <label htmlFor="file" className="mb-1 block text-sm font-medium text-slate-700">
            File
          </label>
          <input
            id="file"
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            required
            onChange={onFile}
            className="block w-full text-base text-slate-700 file:mr-3 file:min-h-12 file:rounded-lg file:border-0 file:bg-teal-700 file:px-4 file:text-base file:font-semibold file:text-white"
          />
          <p className="mt-1 text-xs text-slate-500">
            PDF, JPEG or PNG, up to 10 MB. On a phone you can take a photo or pick one from your
            library.
          </p>
          {file && (
            <p className="mt-1 truncate text-sm text-slate-700">
              {file.name} · {formatBytes(file.size)}
            </p>
          )}
        </div>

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
          placeholder="WA HCA certificate"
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
        <div>
          <Field
            id="expires_on"
            label="Expiry date (optional)"
            type="date"
            value={expiresOn}
            onChange={(event) => setExpiresOn(event.target.value)}
          />
          <p className="mt-1 text-xs text-slate-500">
            Set this so the document shows up in the expiring list.
          </p>
        </div>

        {problem && <ErrorNote>{problem}</ErrorNote>}
        {mutation.isError && <ErrorNote>{errorText(mutation.error)}</ErrorNote>}

        <Button type="submit" loading={mutation.isPending}>
          Upload
        </Button>
        <LinkButton to={`/caregivers/${caregiver.id}`} variant="secondary" fullWidth>
          Cancel
        </LinkButton>
      </form>
    </div>
  );
}

export function DocumentUploadPage() {
  const { id = "" } = useParams();

  const caregiver = useQuery({
    queryKey: ["caregivers", "detail", id],
    queryFn: () => getCaregiver(id),
  });

  if (caregiver.isPending) {
    return <p className="py-8 text-center text-slate-600">Loading...</p>;
  }
  if (caregiver.isError) {
    return <ErrorNote>{errorText(caregiver.error, "Couldn't load this caregiver.")}</ErrorNote>;
  }

  return <UploadForm key={id} caregiver={caregiver.data} />;
}