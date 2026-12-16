"use client";

import { useId, useState, type ReactNode } from "react";

/**
 * Small "i" disclosure for optional details. A real <button> with aria-expanded/aria-controls,
 * so it works with mouse, touch, keyboard (Enter/Space, Escape closes) and screen readers;
 * it never relies on hover. The panel is rendered in the normal flow below the label row.
 */
export function useInfo() {
  const id = useId();
  const [open, setOpen] = useState(false);
  return { id: `${id}-info`, open, setOpen };
}
export type InfoState = ReturnType<typeof useInfo>;

export function InfoButton({
  info,
  label,
}: {
  info: InfoState;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-expanded={info.open}
      aria-controls={info.id}
      aria-label={label}
      title={label}
      onClick={() => info.setOpen(!info.open)}
      onKeyDown={(e) => {
        if (e.key === "Escape" && info.open) {
          e.stopPropagation();
          info.setOpen(false);
        }
      }}
      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:text-accent ${
        info.open ? "text-accent" : ""
      }`}
      data-testid="info-button"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        className="h-[18px] w-[18px]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      >
        <circle cx="10" cy="10" r="8.2" />
        <path d="M10 9v5" strokeLinecap="round" />
        <circle cx="10" cy="6.3" r="0.9" fill="currentColor" stroke="none" />
      </svg>
    </button>
  );
}

export function InfoPanel({
  info,
  children,
  className = "",
}: {
  info: InfoState;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      id={info.id}
      hidden={!info.open}
      className={`rounded-lg border border-line bg-soft px-3 py-2 text-xs text-muted ${className}`}
    >
      {children}
    </div>
  );
}

/** Optional details attached to a field: label text of the button plus the content. */
export interface FieldInfo {
  label: string;
  content: ReactNode;
}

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
  info?: FieldInfo;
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
  info,
}: TextFieldProps) {
  const id = useId();
  const infoState = useInfo();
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
      {info ? (
        <>
          <div className="mb-1.5 flex items-center gap-1">
            <label htmlFor={id} className="block text-sm font-medium">
              {label}
            </label>
            <InfoButton info={infoState} label={info.label} />
          </div>
          <InfoPanel info={infoState} className="mb-2">
            {info.content}
          </InfoPanel>
        </>
      ) : (
        <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
          {label}
        </label>
      )}
      {multiline ? (
        <textarea
          {...common}
          rows={rows}
          onChange={(e) => onChange(e.target.value)}
          className="field resize-y"
        />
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
  info,
  ltrLabels,
}: {
  info?: FieldInfo;
  /** Labels such as "1024 px" keep left-to-right order inside right-to-left pages. */
  ltrLabels?: boolean;
  legend: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  disabled?: boolean;
  columns?: "auto" | "3";
}) {
  const name = useId();
  const infoState = useInfo();
  return (
    <fieldset disabled={disabled} className="min-w-0 disabled:opacity-60">
      {info ? (
        <>
          {/* legend stays the fieldset's first child (its accessible name); the float lets the button sit beside it */}
          <legend className="float-start me-1 text-sm leading-6 font-medium">
            {legend}
          </legend>
          <InfoButton info={infoState} label={info.label} />
          <InfoPanel info={infoState} className="clear-both mt-1">
            {info.content}
          </InfoPanel>
        </>
      ) : (
        <legend className="mb-2 text-sm font-medium">{legend}</legend>
      )}
      {info ? <div className="clear-both mb-2" /> : null}
      <div
        className={
          columns === "3" ? "grid grid-cols-3 gap-2" : "flex flex-wrap gap-2"
        }
      >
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
            {ltrLabels ? <bdi dir="ltr">{o.label}</bdi> : o.label}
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
  info,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  help?: ReactNode;
  disabled?: boolean;
  info?: FieldInfo;
}) {
  const id = useId();
  const infoState = useInfo();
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
      {help || info ? (
        <div className="ms-14 mt-1 text-xs text-muted">
          <div className="flex items-start gap-1">
            <div id={`${id}-help`} className="min-w-0 pt-0.5">
              {help}
            </div>
            {info ? <InfoButton info={infoState} label={info.label} /> : null}
          </div>
          {info ? (
            <InfoPanel info={infoState} className="mt-1">
              {info.content}
            </InfoPanel>
          ) : null}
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

export function Notice({
  tone,
  children,
}: {
  tone: Tone;
  children: ReactNode;
}) {
  return (
    <li
      className={`flex gap-2 rounded-lg border px-3 py-2 text-sm ${toneClass[tone]}`}
    >
      <span aria-hidden="true" className="mt-0.5 shrink-0">
        {tone === "error"
          ? "⛔"
          : tone === "warn"
            ? "⚠️"
            : tone === "ok"
              ? "✓"
              : "ℹ️"}
      </span>
      <span className="min-w-0">{children}</span>
    </li>
  );
}
