import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import { ApiError } from "../api/client";
import type { Role } from "../api/types";
import {
  getUser,
  resetMfa,
  resetPassword,
  unlockUser,
  updateUser,
  type TeamUser,
} from "../api/users";
import { useAuth } from "../auth/context";
import { Badge } from "../components/Badge";
import { TempPasswordField } from "../components/TempPasswordField";
import { Button, ErrorNote, Field, InfoNote, LinkButton, Select } from "../components/ui";
import { errorText } from "../lib/errors";
import { formatDateTime } from "../lib/format";
import { checkTempPassword } from "../lib/password";

function EditForm({ person, isSelf }: { person: TeamUser; isSelf: boolean }) {
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState(person.full_name);
  const [role, setRole] = useState<Role>(person.role);

  const mutation = useMutation({
    mutationFn: () =>
      updateUser(person.id, isSelf ? { full_name: fullName.trim() } : { full_name: fullName.trim(), role }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["team"] }),
        queryClient.invalidateQueries({ queryKey: ["me"] }),
      ]);
    },
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate();
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-4"
    >
      <Field
        id="full_name"
        label="Full name"
        autoComplete="off"
        required
        minLength={2}
        maxLength={120}
        value={fullName}
        onChange={(event) => setFullName(event.target.value)}
      />
      <div>
        <Select
          id="role"
          label="Role"
          disabled={isSelf}
          value={role}
          onChange={(event) => setRole(event.target.value as Role)}
        >
          <option value="staff">Staff</option>
          <option value="owner">Owner</option>
        </Select>
        {isSelf && (
          <p className="mt-1 text-xs text-slate-500">You can't change your own role.</p>
        )}
      </div>
      {mutation.isError && <ErrorNote>{errorText(mutation.error)}</ErrorNote>}
      {mutation.isSuccess && <p className="text-sm font-medium text-emerald-700">Saved.</p>}
      <Button type="submit" loading={mutation.isPending}>
        Save changes
      </Button>
    </form>
  );
}

function ResetPasswordForm({ person }: { person: TeamUser }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () => resetPassword(person.id, password),
    onSuccess: async () => {
      setOpen(false);
      setPassword("");
      await queryClient.invalidateQueries({ queryKey: ["team"] });
    },
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const passwordProblem = checkTempPassword(password, person.email);
    if (passwordProblem) return setProblem(passwordProblem);
    setProblem(null);
    mutation.mutate();
  }

  if (!open) {
    return (
      <div className="space-y-3">
        {mutation.isSuccess && (
          <InfoNote>
            Password reset. {person.full_name} was signed out everywhere and will choose a new
            password at the next sign-in.
          </InfoNote>
        )}
        <Button variant="secondary" onClick={() => setOpen(true)}>
          Reset password
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-4"
    >
      <TempPasswordField
        id="reset_password"
        label="New temporary password"
        value={password}
        onChange={setPassword}
      />
      {problem && <ErrorNote>{problem}</ErrorNote>}
      {mutation.isError && <ErrorNote>{errorText(mutation.error)}</ErrorNote>}
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={mutation.isPending}
          onClick={() => setOpen(false)}
        >
          Cancel
        </Button>
        <Button type="submit" loading={mutation.isPending}>
          Set password
        </Button>
      </div>
    </form>
  );
}

function Detail({ person, isSelf }: { person: TeamUser; isSelf: boolean }) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["team"] });

  const toggle = useMutation({
    mutationFn: () => updateUser(person.id, { is_active: !person.is_active }),
    onSuccess: refresh,
  });
  const unlock = useMutation({ mutationFn: () => unlockUser(person.id), onSuccess: refresh });
  const mfa = useMutation({ mutationFn: () => resetMfa(person.id), onSuccess: refresh });

  const failure = toggle.isError
    ? toggle.error
    : unlock.isError
      ? unlock.error
      : mfa.isError
        ? mfa.error
        : null;
  const busy = toggle.isPending || unlock.isPending || mfa.isPending;

  function onToggle() {
    const question = person.is_active
      ? `Deactivate ${person.full_name}? They will be signed out and unable to sign in until reactivated.`
      : `Reactivate ${person.full_name}?`;
    if (window.confirm(question)) toggle.mutate();
  }

  function onResetMfa() {
    const question = `Turn off two-step sign-in for ${person.full_name}? They will be signed out and can set it up again afterwards.`;
    if (window.confirm(question)) mfa.mutate();
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <Link to="/team" className="text-sm font-medium text-teal-700">
          ← Team
        </Link>

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{person.full_name}</h1>
            <p className="truncate text-slate-600">{person.email}</p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <Badge tone={person.role === "owner" ? "blue" : "gray"}>
              {person.role === "owner" ? "Owner" : "Staff"}
            </Badge>
            {isSelf && <Badge tone="green">You</Badge>}
            {!person.is_active && <Badge tone="red">Inactive</Badge>}
            {person.is_locked && <Badge tone="amber">Locked</Badge>}
          </div>
        </div>

        <dl className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
          <div>
            <dt className="text-slate-500">Two-step sign-in</dt>
            <dd className="font-medium text-slate-900">{person.totp_enabled ? "On" : "Off"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Password</dt>
            <dd className="font-medium text-slate-900">
              {person.must_change_password
                ? "Temporary, must be changed at next sign-in"
                : person.password_changed_at
                  ? `Changed ${formatDateTime(person.password_changed_at)}`
                  : "Set when the account was created"}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Added</dt>
            <dd className="font-medium text-slate-900">{formatDateTime(person.created_at)}</dd>
          </div>
        </dl>
      </div>

      {isSelf && (
        <InfoNote>
          This is your own account. To change your password, use the Account tab. You can't
          deactivate yourself or change your own role, so there is always an owner.
        </InfoNote>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">Details</h2>
        <EditForm key={`${person.id}-${person.full_name}-${person.role}`} person={person} isSelf={isSelf} />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">Account actions</h2>
        {failure !== null && <ErrorNote>{errorText(failure)}</ErrorNote>}

        {person.is_locked && (
          <Button variant="secondary" loading={unlock.isPending} disabled={busy} onClick={() => unlock.mutate()}>
            Unlock account
          </Button>
        )}
        {!isSelf && <ResetPasswordForm key={person.id} person={person} />}
        {!isSelf && person.totp_enabled && (
          <Button variant="secondary" loading={mfa.isPending} disabled={busy} onClick={onResetMfa}>
            Reset two-step sign-in
          </Button>
        )}
        {!isSelf && (
          <Button variant="secondary" loading={toggle.isPending} disabled={busy} onClick={onToggle}>
            {person.is_active ? "Deactivate account" : "Reactivate account"}
          </Button>
        )}
      </section>
    </div>
  );
}

export function TeamDetailPage() {
  const { id = "" } = useParams();
  const { user: me } = useAuth();

  const person = useQuery({ queryKey: ["team", "detail", id], queryFn: () => getUser(id) });

  if (person.isPending) {
    return <p className="py-8 text-center text-slate-600">Loading...</p>;
  }

  if (person.isError) {
    const missing = person.error instanceof ApiError && person.error.status === 404;
    return (
      <div className="space-y-4">
        <ErrorNote>
          {missing ? "That person doesn't exist." : errorText(person.error, "Couldn't load this person.")}
        </ErrorNote>
        <LinkButton to="/team" variant="secondary">
          Back to the team
        </LinkButton>
      </div>
    );
  }

  return <Detail key={person.data.id} person={person.data} isSelf={me?.id === person.data.id} />;
}
