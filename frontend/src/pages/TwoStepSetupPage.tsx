import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import { useNavigate } from "react-router";
import { enableTwoStep, startTwoStepSetup } from "../api/security";
import { useAuth } from "../auth/context";
import { Button, ErrorNote, Field, InfoNote, LinkButton } from "../components/ui";
import { errorText } from "../lib/errors";
import { cleanCode, groupSecret } from "../lib/twostep";

export function TwoStepSetupPage() {
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [code, setCode] = useState("");

  const setup = useMutation({
    mutationFn: startTwoStepSetup,
    onSuccess: () => setCode(""),
  });
  const enable = useMutation({
    mutationFn: () => enableTwoStep(code),
    onSuccess: (updated) => {
      queryClient.setQueryData(["me"], updated);
      navigate("/", { replace: true });
    },
  });

  if (!user) return null;
  const required = user.must_setup_mfa;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    enable.mutate();
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-sm space-y-4">
        <h1 className="text-center text-2xl font-bold tracking-tight text-slate-900">
          Two-step sign-in
        </h1>

        {required && (
          <InfoNote>Owners must turn on two-step sign-in before using the app.</InfoNote>
        )}

        {user.totp_enabled ? (
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-slate-700">Two-step sign-in is on for your account.</p>
            <LinkButton to="/account" variant="secondary" fullWidth>
              Back to account
            </LinkButton>
          </div>
        ) : !setup.data ? (
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-slate-700">
              After your password, you'll enter a 6-digit code from an app on your phone, such as
              Google Authenticator, Microsoft Authenticator or 1Password. It protects the account
              even if the password is stolen.
            </p>
            {setup.isError && <ErrorNote>{errorText(setup.error)}</ErrorNote>}
            <Button loading={setup.isPending} onClick={() => setup.mutate()}>
              Start setup
            </Button>
          </div>
        ) : (
          <form
            onSubmit={onSubmit}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <p className="text-slate-700">
              1. Scan this with your authenticator app.
            </p>
            <div className="flex justify-center rounded-lg bg-white p-3">
              <QRCodeSVG value={setup.data.otpauth_uri} size={176} />
            </div>
            <div className="space-y-1">
              <p className="text-sm text-slate-600">Can't scan? Enter this key by hand:</p>
              <p className="select-all break-words rounded-lg bg-slate-100 px-3 py-2 font-mono text-sm text-slate-900">
                {groupSecret(setup.data.secret)}
              </p>
            </div>

            <p className="text-slate-700">2. Enter the 6-digit code the app shows.</p>
            <Field
              id="code"
              label="Code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              required
              value={code}
              onChange={(event) => setCode(cleanCode(event.target.value))}
            />

            {enable.isError && <ErrorNote>{errorText(enable.error)}</ErrorNote>}

            <Button type="submit" loading={enable.isPending} disabled={code.length !== 6}>
              Turn on two-step sign-in
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={setup.isPending || enable.isPending}
              onClick={() => setup.mutate()}
            >
              Start over with a new code
            </Button>
          </form>
        )}

        {required ? (
          <Button variant="secondary" onClick={() => void logout()}>
            Sign out
          </Button>
        ) : (
          !user.totp_enabled && (
            <LinkButton to="/account" variant="secondary" fullWidth>
              Cancel
            </LinkButton>
          )
        )}
      </div>
    </main>
  );
}