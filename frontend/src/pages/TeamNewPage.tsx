import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";
import { createUser, type NewUserInput } from "../api/users";
import type { Role } from "../api/types";
import { TempPasswordField } from "../components/TempPasswordField";
import { Button, ErrorNote, Field, LinkButton, Select } from "../components/ui";
import { errorText } from "../lib/errors";
import { checkTempPassword } from "../lib/password";

export function TeamNewPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("staff");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (input: NewUserInput) => createUser(input),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ["team"] });
      navigate(`/team/${created.id}`, { replace: true });
    },
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const passwordProblem = checkTempPassword(password, email);
    if (passwordProblem) return setProblem(passwordProblem);
    setProblem(null);
    mutation.mutate({ email: email.trim(), full_name: fullName.trim(), role, password });
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="space-y-1">
        <Link to="/team" className="text-sm font-medium text-teal-700">
          ← Team
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Add a team member</h1>
      </div>

      <form
        onSubmit={onSubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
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
        <Field
          id="email"
          label="Email"
          type="email"
          inputMode="email"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <div>
          <Select
            id="role"
            label="Role"
            value={role}
            onChange={(event) => setRole(event.target.value as Role)}
          >
            <option value="staff">Staff</option>
            <option value="owner">Owner</option>
          </Select>
          <p className="mt-1 text-xs text-slate-500">
            Owners see fees and revenue and manage the team. Staff can't.
          </p>
        </div>
        <TempPasswordField
          id="password"
          label="Temporary password"
          value={password}
          onChange={setPassword}
        />

        {problem && <ErrorNote>{problem}</ErrorNote>}
        {mutation.isError && <ErrorNote>{errorText(mutation.error)}</ErrorNote>}

        <Button type="submit" loading={mutation.isPending}>
          Create account
        </Button>
        <LinkButton to="/team" variant="secondary" fullWidth>
          Cancel
        </LinkButton>
      </form>
    </div>
  );
}