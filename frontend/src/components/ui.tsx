import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from "react";
import { Link, type LinkProps } from "react-router";

const inputClass =
  "block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base text-slate-900 shadow-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/30";

function labelClass(hidden: boolean): string {
  return hidden ? "sr-only" : "mb-1 block text-sm font-medium text-slate-700";
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  id: string;
  hideLabel?: boolean;
};

export function Field({ label, id, hideLabel = false, ...props }: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className={labelClass(hideLabel)}>
        {label}
      </label>
      <input id={id} {...props} className={inputClass} />
    </div>
  );
}

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  id: string;
  hideLabel?: boolean;
};

export function Select({ label, id, hideLabel = false, children, ...props }: SelectProps) {
  return (
    <div>
      <label htmlFor={id} className={labelClass(hideLabel)}>
        {label}
      </label>
      <select id={id} {...props} className={inputClass}>
        {children}
      </select>
    </div>
  );
}

type Variant = "primary" | "secondary";

const buttonBase =
  "inline-flex min-h-12 items-center justify-center rounded-lg px-5 text-base font-semibold transition disabled:opacity-60";

function buttonLook(variant: Variant): string {
  return variant === "primary"
    ? "bg-teal-700 text-white hover:bg-teal-800 active:bg-teal-900"
    : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50";
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  variant?: Variant;
  fullWidth?: boolean;
};

export function Button({
  loading = false,
  variant = "primary",
  fullWidth = true,
  className = "",
  children,
  disabled,
  ...props
}: ButtonProps) {
  const width = fullWidth ? "w-full" : "w-auto";
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`${buttonBase} ${buttonLook(variant)} ${width} ${className}`}
    >
      {loading ? "Please wait..." : children}
    </button>
  );
}

type LinkButtonProps = Omit<LinkProps, "className"> & {
  variant?: Variant;
  fullWidth?: boolean;
  className?: string;
};

export function LinkButton({
  variant = "primary",
  fullWidth = false,
  className = "",
  ...props
}: LinkButtonProps) {
  const width = fullWidth ? "w-full" : "w-auto";
  return <Link {...props} className={`${buttonBase} ${buttonLook(variant)} ${width} ${className}`} />;
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
      {children}
    </p>
  );
}

export function InfoNote({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
      {children}
    </p>
  );
}