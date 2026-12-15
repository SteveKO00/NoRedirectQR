"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { format } from "@/lib/i18n/format";
import type { Dictionary } from "@/lib/i18n/types";
import {
  DONATION_CURRENCY,
  DONATION_MAX_MINOR,
  DONATION_MIN_MINOR,
  DONATION_PRESETS_MINOR,
  fromMinor,
  validateDonationAmount,
} from "@/lib/donations/money";

type DonateDict = Dictionary["donate"];

/**
 * UI state. "completed" is only ever set from a status returned by our own server after it
 * re-fetched the order from PayPal and verified recipient, order, amount and currency.
 * The PayPal JS callbacks alone never produce a success message.
 */
type Phase =
  | "idle"
  | "loading"
  | "ready"
  | "processing"
  | "completed"
  | "pending"
  | "failed"
  | "cancelled"
  | "unverified"
  | "unknown"
  | "error";

type ServerStatus = "completed" | "pending" | "failed" | "unverified" | "not_found";

interface PayPalButtonsInstance {
  render(container: HTMLElement): Promise<void>;
  close?: () => Promise<void>;
}
interface PayPalNamespace {
  Buttons(options: Record<string, unknown>): PayPalButtonsInstance;
}
declare global {
  interface Window {
    paypal?: PayPalNamespace;
  }
}

let sdkPromise: Promise<PayPalNamespace> | null = null;

function loadPayPalSdk(clientId: string): Promise<PayPalNamespace> {
  if (window.paypal) return Promise.resolve(window.paypal);
  if (sdkPromise) return sdkPromise;
  sdkPromise = new Promise((resolve, reject) => {
    const params = new URLSearchParams({
      "client-id": clientId,
      currency: DONATION_CURRENCY,
      intent: "capture",
      components: "buttons",
    });
    const s = document.createElement("script");
    s.src = `https://www.paypal.com/sdk/js?${params.toString()}`;
    s.async = true;
    s.onload = () => (window.paypal ? resolve(window.paypal) : reject(new Error("paypal_missing")));
    s.onerror = () => {
      sdkPromise = null;
      s.remove();
      reject(new Error("paypal_load_failed"));
    };
    document.head.appendChild(s);
  });
  return sdkPromise;
}

const PHASE_FROM_SERVER: Record<ServerStatus, Phase> = {
  completed: "completed",
  pending: "pending",
  failed: "failed",
  unverified: "unverified",
  not_found: "unknown",
};

async function postJson(url: string, body?: unknown): Promise<Response> {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
}

async function readStatus(res: Response): Promise<Phase> {
  if (!res.ok) return "unknown";
  const data = (await res.json().catch(() => null)) as {
    status?: ServerStatus;
  } | null;
  return (data?.status && PHASE_FROM_SERVER[data.status]) || "unknown";
}

/** Colors the brand name like the logo: "NoRedirect" in the text color (white in dark mode), "QR" in the accent. */
function withBrand(text: string) {
  const parts = text.split("NoRedirectQR");
  return parts.map((part, i) => (
    <span key={i}>
      {part}
      {i < parts.length - 1 ? (
        <span dir="ltr">
          <span className="text-fg">NoRedirect</span>QR
        </span>
      ) : null}
    </span>
  ));
}

export function DonationSection({
  t,
  mode,
  clientId,
  paypalMeHandle,
}: {
  t: DonateDict;
  mode: "checkout" | "link";
  clientId: string;
  paypalMeHandle: string;
}) {
  const id = useId();
  const [preset, setPreset] = useState<number | "custom">(DONATION_PRESETS_MINOR[1]);
  const [custom, setCustom] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [linkOpened, setLinkOpened] = useState(false);
  const buttonsRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<PayPalButtonsInstance | null>(null);

  const amountValue = preset === "custom" ? custom.trim() : fromMinor(preset);
  const amountMinor = validateDonationAmount(amountValue, DONATION_CURRENCY);
  const amountInvalid = preset === "custom" && custom.trim() !== "" && amountMinor === null;

  const closeButtons = useCallback(() => {
    const inst = instanceRef.current;
    instanceRef.current = null;
    inst?.close?.().catch(() => undefined);
    if (buttonsRef.current) buttonsRef.current.replaceChildren();
  }, []);

  useEffect(() => closeButtons, [closeButtons]);

  /** Polls our server a few times while PayPal reports the capture as pending. */
  const pollPending = useCallback(async (orderId: string) => {
    for (const delay of [4000, 8000, 15000]) {
      await new Promise((r) => setTimeout(r, delay));
      try {
        const res = await fetch(`/api/donations/orders/${encodeURIComponent(orderId)}`, { cache: "no-store" });
        const next = await readStatus(res);
        if (next !== "pending") {
          setPhase(next === "unknown" ? "pending" : next);
          return;
        }
      } catch {
        return;
      }
    }
  }, []);

  const start = useCallback(async () => {
    if (mode !== "checkout" || amountMinor === null) return;
    // The amount is fixed for this set of buttons; changing it resets the flow (see changeAmount).
    const amount = fromMinor(amountMinor);
    closeButtons();
    setPhase("loading");
    try {
      const paypal = await loadPayPalSdk(clientId);
      const container = buttonsRef.current;
      if (!container) return;
      const inst = paypal.Buttons({
        style: { layout: "vertical", label: "donate", tagline: false },
        createOrder: async () => {
          const res = await postJson("/api/donations/orders", {
            amount,
            currency: DONATION_CURRENCY,
          });
          const data = (await res.json().catch(() => null)) as {
            id?: string;
          } | null;
          if (!res.ok || !data?.id) throw new Error("create_failed");
          return data.id;
        },
        onApprove: async (data: { orderID?: string }) => {
          const orderId = String(data?.orderID ?? "");
          setPhase("processing");
          try {
            const res = await postJson(`/api/donations/orders/${encodeURIComponent(orderId)}/capture`);
            const next = await readStatus(res);
            setPhase(next);
            closeButtons();
            if (next === "pending") void pollPending(orderId);
          } catch {
            setPhase("unknown");
            closeButtons();
          }
        },
        onCancel: () => setPhase("cancelled"),
        onError: () => setPhase("error"),
      });
      instanceRef.current = inst;
      await inst.render(container);
      setPhase((p) => (p === "loading" ? "ready" : p));
    } catch {
      closeButtons();
      setPhase("error");
    }
  }, [amountMinor, clientId, closeButtons, mode, pollPending]);

  // Changing the amount after the PayPal buttons were shown resets the flow so the
  // order is always created for the amount currently on screen.
  const changeAmount = (next: number | "custom") => {
    setPreset(next);
    if (phase !== "idle") {
      closeButtons();
      setPhase("idle");
    }
  };

  const message =
    phase === "loading"
      ? t.loading
      : phase === "processing"
        ? t.processing
        : phase === "completed"
          ? t.completed
          : phase === "pending"
            ? t.pending
            : phase === "failed"
              ? t.failed
              : phase === "cancelled"
                ? t.cancelled
                : phase === "unverified"
                  ? t.unverified
                  : phase === "unknown"
                    ? t.unknown
                    : phase === "error"
                      ? t.error
                      : "";

  // Link mode cannot verify a payment, so the thank-you is conditional ("If you donated…").
  const shown = mode === "link" ? (linkOpened ? t.linkThanks : "") : message;
  const busy = phase === "loading" || phase === "processing";
  const showForm = mode === "checkout" && phase !== "completed";

  return (
    <section id="support" aria-labelledby={`${id}-h`} className="scroll-mt-20">
      <div className="card neon-card glow-card p-5 sm:p-6">
        <h2 id={`${id}-h`} className="neon-title text-2xl font-bold tracking-tight sm:text-3xl">
          {withBrand(t.heading)}
        </h2>
        <p className="mt-2 text-muted">{t.text}</p>

        {mode === "link" ? (
          <div className="mt-5">
            <a
              href={`https://www.paypal.com/paypalme/${encodeURIComponent(paypalMeHandle)}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setLinkOpened(true)}
              className="btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-3 font-semibold transition-colors"
            >
              {t.linkButton}
            </a>
            <p className="mt-3 text-xs text-muted">{t.linkNote}</p>
          </div>
        ) : (
          <>
            {showForm && (
              <fieldset className="mt-5" disabled={busy}>
                <legend className="text-sm font-medium">{t.amountLabel}</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {DONATION_PRESETS_MINOR.map((m) => (
                    <label
                      key={m}
                      className="cursor-pointer rounded-lg border border-line-strong px-3 py-2 text-sm font-medium has-checked:border-accent has-checked:bg-accent-soft has-checked:text-accent has-focus-visible:ring-2 has-focus-visible:ring-accent"
                    >
                      <input
                        type="radio"
                        name={`${id}-amount`}
                        className="sr-only"
                        checked={preset === m}
                        onChange={() => changeAmount(m)}
                      />
                      <span dir="ltr">${fromMinor(m)}</span>
                    </label>
                  ))}
                  <label className="cursor-pointer rounded-lg border border-line-strong px-3 py-2 text-sm font-medium has-checked:border-accent has-checked:bg-accent-soft has-checked:text-accent has-focus-visible:ring-2 has-focus-visible:ring-accent">
                    <input
                      type="radio"
                      name={`${id}-amount`}
                      className="sr-only"
                      checked={preset === "custom"}
                      onChange={() => changeAmount("custom")}
                    />
                    {t.customLabel}
                  </label>
                </div>
                {preset === "custom" && (
                  <div className="mt-3">
                    <label htmlFor={`${id}-custom`} className="sr-only">
                      {t.customLabel}
                    </label>
                    <input
                      id={`${id}-custom`}
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      dir="ltr"
                      placeholder="10.00"
                      value={custom}
                      onChange={(e) => {
                        setCustom(e.target.value);
                        if (phase !== "idle") {
                          closeButtons();
                          setPhase("idle");
                        }
                      }}
                      aria-invalid={amountInvalid || undefined}
                      aria-describedby={amountInvalid ? `${id}-err` : undefined}
                      className="w-32 rounded-lg border border-line-strong bg-elev px-3 py-2 text-sm"
                    />
                    {amountInvalid && (
                      <p id={`${id}-err`} className="mt-2 text-sm text-danger">
                        {format(t.invalidAmount, {
                          min: fromMinor(DONATION_MIN_MINOR),
                          max: fromMinor(DONATION_MAX_MINOR),
                        })}
                      </p>
                    )}
                  </div>
                )}
                {(phase === "idle" || phase === "cancelled" || phase === "error" || phase === "failed") && (
                  <button
                    type="button"
                    onClick={start}
                    disabled={amountMinor === null}
                    className="mt-4 inline-flex items-center gap-2 rounded-lg border border-line-strong px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-soft disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {t.start}
                  </button>
                )}
              </fieldset>
            )}
            <div ref={buttonsRef} className="mt-4 max-w-sm empty:hidden" />
            <p className="mt-3 text-xs text-muted">{t.processorNote}</p>
          </>
        )}

        <p role="status" aria-live="polite" className={shown ? "mt-4 text-sm font-medium text-accent" : "sr-only"}>
          {shown}
        </p>
      </div>
    </section>
  );
}
