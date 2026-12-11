import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { api, ApiError } from "../api/client";
import { useAuth } from "../auth/context";
import { Button, ErrorNote, Field, InfoNote } from "../components/ui";

export function ChangePasswordPage() {
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const forced = user?.must_change_password ?? false;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (next.length < 12) return setError("The new password must be at least 12 characters.");
    if (next !== confirm) return setError("The two new passwords don't match.");
    if (next === current) return setError("The new password must be different from the current one.");

    setBusy(true);
    try {
      await api<void>("/auth/password", {
        method: "POST",
        body: { current_password: current, new_password: next },
      });
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      navigate("/", { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-sm">
        <h1 className="mb-6 text-center text-2xl font-bold tracking-tight text-slate-900">
          Change your password
        </h1>

        <form
          onSubmit={onSubmit}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          {forced && (
            <InfoNote>
              You're using a temporary password. Choose your own to continue.
            </InfoNote>
          )}
          <Field
            id="current"
            label={forced ? "Temporary password" : "Current password"}
            type="password"
            autoComplete="current-password"
            required
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
          />
          <Field
            id="next"
            label="New password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            required
            value={next}
            onChange={(event) => setNext(event.target.value)}
          />
          <p className="-mt-2 text-xs text-slate-500">
            At least 12 characters. A few random words is easy to remember and hard to guess.
          </p>
          <Field
            id="confirm"
            label="Repeat new password"
            type="password"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
          />
          {error && <ErrorNote>{error}</ErrorNote>}
          <Button type="submit" loading={busy}>
            Save new password
          </Button>
          {forced ? (
            <Button type="button" variant="secondary" onClick={() => void logout()}>
              Sign out
            </Button>
          ) : (
            <Button type="button" variant="secondary" onClick={() => navigate(-1)}>
              Cancel
            </Button>
          )}
        </form>
      </div>
    </main>
  );
}