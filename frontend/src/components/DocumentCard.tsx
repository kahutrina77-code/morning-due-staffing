import { useMutation, useQueryClient } from "@tanstack/react-query";
import { documentDownloadUrl, purgeDocument, updateDocument } from "../api/documents";
import type { DocumentItem } from "../api/types";
import { useAuth } from "../auth/context";
import { errorText } from "../lib/errors";
import { formatBytes } from "../lib/files";
import { formatDate } from "../lib/format";
import { DOCUMENT_TYPE_LABELS } from "../lib/labels";
import { Badge, ExpiryBadge } from "./Badge";
import { Button, ErrorNote, LinkButton } from "./ui";

export function DocumentCard({ document }: { document: DocumentItem }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["caregivers"] }),
      queryClient.invalidateQueries({ queryKey: ["documents"] }),
    ]);
  }

  const archive = useMutation({
    mutationFn: (archived: boolean) => updateDocument(document.id, { archived }),
    onSuccess: refresh,
  });
  const purge = useMutation({
    mutationFn: () => purgeDocument(document.id),
    onSuccess: refresh,
  });

  const typeLabel = DOCUMENT_TYPE_LABELS[document.doc_type];
  const expiry = document.expires_on
    ? `Expires ${formatDate(document.expires_on)}`
    : "No expiry date";
  const busy = archive.isPending || purge.isPending;
  const failure = archive.isError ? archive.error : purge.isError ? purge.error : null;
  const isOwner = user?.role === "owner";

  function onPurge() {
    const question =
      "Permanently delete this document and its file? This can't be undone, and the file can't be recovered.";
    if (window.confirm(question)) purge.mutate();
  }

  return (
    <div
      className={`rounded-xl border border-slate-200 bg-white p-4 ${document.archived ? "opacity-75" : ""}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-900">{document.label ?? typeLabel}</p>
          <p className="text-sm text-slate-600">
            {document.label ? `${typeLabel} · ` : ""}
            {expiry}
          </p>
          <p className="truncate text-xs text-slate-500">
            {document.original_filename} · {formatBytes(document.size_bytes)}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {document.archived ? <Badge>Archived</Badge> : <ExpiryBadge status={document.expiry_status} />}
        </div>
      </div>

      {document.expiry_status === "expired" && !document.archived && (
        <p className="mt-2 text-sm text-amber-800">
          Renewed? Upload the new document, then archive this one so it stops triggering warnings.
        </p>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <a
          href={documentDownloadUrl(document.id)}
          className="inline-flex min-h-12 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 text-base font-semibold text-slate-800 hover:bg-slate-50"
        >
          Download
        </a>
        <LinkButton to={`/documents/${document.id}/edit`} variant="secondary" fullWidth>
          Edit
        </LinkButton>
        <Button
          variant="secondary"
          loading={archive.isPending}
          disabled={busy}
          onClick={() => archive.mutate(!document.archived)}
        >
          {document.archived ? "Restore" : "Archive"}
        </Button>
        {isOwner && document.archived && (
          <button
            type="button"
            disabled={busy}
            onClick={onPurge}
            className="inline-flex min-h-12 items-center justify-center rounded-lg border border-red-300 bg-white px-5 text-base font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
          >
            {purge.isPending ? "Please wait..." : "Delete permanently"}
          </button>
        )}
      </div>

      {failure !== null && (
        <div className="mt-3">
          <ErrorNote>{errorText(failure)}</ErrorNote>
        </div>
      )}
    </div>
  );
}