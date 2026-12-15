import { generateTempPassword } from "../lib/password";
import { Button, Field } from "./ui";

interface Props {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}

export function TempPasswordField({ id, label, value, onChange }: Props) {
  return (
    <div className="space-y-2">
      <Field
        id={id}
        label={label}
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        required
        minLength={12}
        maxLength={128}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <Button type="button" variant="secondary" onClick={() => onChange(generateTempPassword())}>
        Generate a password
      </Button>
      <p className="text-xs text-slate-500">
        At least 12 characters. They'll choose their own at first sign-in. Tell them this one in
        person or by phone, never by text or email.
      </p>
    </div>
  );
}