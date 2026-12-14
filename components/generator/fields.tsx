"use client";

import { useId, useState, type ReactNode } from "react";

interface TextFieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  help?: string;
  type?: "text" | "url" | "email" | "tel" | "password";
  multiline?: boolean;
  rows?: number;
  maxLength?: number;
  autoComplete?: string;
  inputMode?: "text" | "url" | "email" | "tel";
  dir?: "ltr" | "auto";
  revealLabels?: { show: string; hide: string };
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  help,
  type = "text",
  multiline,
  rows = 4,
  maxLength = 4000,
  autoComplete = "off",
  inputMode,
  dir = "auto",
  revealLabels,
}: TextFieldProps) {
  const id = useId();
  const helpId = `${id}-help`;
  const [revealed, setRevealed] = useState(false);
  const common = {
    id,
    value,
    placeholder,
    maxLength,
    dir,
    autoComplete,
    spellCheck: false,
    "aria-describedby": help ? helpId : undefined,
    className: "field",
  } as const;

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      {multiline ? (
        <textarea {...common} rows={rows} onChange={(e) => onChange(e.target.value)} className="field resize-y" />
      ) : (
        <div className="relative">
          <input
            {...common}
            type={type === "password" && revealed ? "text" : type}
            inputMode={inputMode}
            onChange={(e) => onChange(e.target.value)}
            className={`field ${revealLabels ? "pe-20" : ""}`}
          />
          {revealLabels ? (
            <button
              type="button"
              onClick={() => setRevealed((r) => !r)}
              aria-pressed={revealed}
              aria-controls={id}
              className="absolute inset-y-1 end-1 rounded-md px-3 text-sm text-muted hover:bg-soft hover:text-fg"
            >
              {revealed ? revealLabels.hide : revealLabels.show}
            </button>
          ) : null}
        </div>
      )}
      {help ? (
        <p id={helpId} className="mt-1.5 text-xs text-muted">
          {help}
        </p>
      ) : null}
    </div>
  );
}

export function ChoiceGroup<T extends string>({
  legend,
  value,
  options,
  onChange,
  disabled,
  columns = "auto",
}: {
  legend: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  disabled?: boolean;
  columns?: "auto" | "3";
}) {
  const name = useId();
  return (
    <fieldset disabled={disabled} className="min-w-0 disabled:opacity-60">
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className={columns === "3" ? "grid grid-cols-3 gap-2" : "flex flex-wrap gap-2"}>
        {options.map((o) => (
          <label
            key={o.value}
            className={`relative flex min-h-10 cursor-pointer items-center justify-center rounded-lg border px-3 py-2 text-center text-sm transition-colors has-[:focus-visible]:shadow-[var(--glow-focus)] ${
              value === o.value
                ? "border-accent bg-accent-soft font-medium text-accent glow-ring"
                : "border-line hover:border-line-strong hover:bg-soft"
            }`}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
  help,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  help?: ReactNode;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className={disabled ? "opacity-60" : ""}>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-3">
        <input
          id={id}
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled}
          aria-describedby={help ? `${id}-help` : undefined}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="relative mt-0.5 inline-flex h-6 w-11 shrink-0 rounded-full border border-line-strong bg-soft transition-colors peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:shadow-[var(--glow-focus)] after:absolute after:top-0.5 after:start-0.5 after:h-[18px] after:w-[18px] after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5 rtl:peer-checked:after:-translate-x-5"
        />
        <span className="text-sm font-medium">{label}</span>
      </label>
      {help ? (
        <div id={`${id}-help`} className="ms-14 mt-1 text-xs text-muted">
          {help}
        </div>
      ) : null}
    </div>
  );
}

export type Tone = "error" | "warn" | "info" | "ok";

const toneClass: Record<Tone, string> = {
  error: "border-danger/40 bg-danger-soft text-danger",
  warn: "border-warn/40 bg-warn-soft text-warn",
  info: "border-line bg-soft text-muted",
  ok: "border-ok/40 bg-ok-soft text-ok",
};

export function Notice({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <li className={`flex gap-2 rounded-lg border px-3 py-2 text-sm ${toneClass[tone]}`}>
      <span aria-hidden="true" className="mt-0.5 shrink-0">
        {tone === "error" ? "⛔" : tone === "warn" ? "⚠️" : tone === "ok" ? "✓" : "ℹ️"}
      </span>
      <span className="min-w-0">{children}</span>
    </li>
  );
}
