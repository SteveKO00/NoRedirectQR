"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { format } from "@/lib/i18n/format";
import type { Dictionary } from "@/lib/i18n/types";
import {
  buildPayload,
  emptyForms,
  type FormState,
  type Msg,
  type QrType,
} from "@/lib/qr/payload";
import { assessQuality, type Ecl } from "@/lib/qr/quality";
import { downloadFileName } from "@/lib/qr/filename";
import { renderQrBlob } from "@/lib/qr/render";
import { LogoError, LOGO_ACCEPT, processLogo } from "@/lib/qr/logo";
import {
  defaultStyle,
  DOT_TYPES,
  effectiveEcl,
  EYE_CENTER_TYPES,
  EYE_FRAME_TYPES,
  PNG_SIZES,
  type LogoSize,
  type StyleState,
} from "@/lib/qr/style";
import {
  ChoiceGroup,
  InfoButton,
  InfoPanel,
  Notice,
  TextField,
  useInfo,
} from "./fields";
import { HistoryPanel, type HistoryApi } from "./HistoryPanel";
import { useHistory } from "./useHistory";

type GenDict = Dictionary["generator"];
type HistDict = Dictionary["history"];

const TYPES: QrType[] = ["url", "wifi", "text", "email", "vcard"];

type Status = { tone: "ok" | "error"; text: string } | null;

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Keep the object URL alive long enough for slower browsers to start saving it.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function QrGenerator({ t, h }: { t: GenDict; h: HistDict }) {
  const [type, setType] = useState<QrType>("url");
  const [forms, setForms] = useState<FormState>(emptyForms);
  const [style, setStyle] = useState<StyleState>(defaultStyle);
  const [size, setSize] = useState<number>(1024);
  const logoInfo = useInfo();
  const eclInfo = useInfo();
  const svgInfo = useInfo();
  // The preview remembers which input it was rendered from, so stale previews are never offered for download.
  const [preview, setPreview] = useState<{ url: string; for: unknown } | null>(
    null,
  );
  const [rendering, setRendering] = useState(false);
  const [renderError, setRenderError] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const downloadingRef = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const tabIds = useId();
  const history: HistoryApi = useHistory();

  const msg = useCallback(
    (m: Msg) =>
      format((t.messages as Record<string, string>)[m.key] ?? m.key, m.values),
    [t],
  );

  const result = useMemo(() => buildPayload(type, forms), [type, forms]);
  const quality = useMemo(
    () =>
      assessQuality({
        payload: result.payload,
        ecl: effectiveEcl(style),
        fg: style.fg,
        bg: style.bg,
        hasLogo: !!style.logo,
        dotType: style.dotType,
      }),
    [result.payload, style],
  );
  const canRender =
    result.payload !== "" &&
    result.errors.length === 0 &&
    quality.errors.length === 0;
  const target = useMemo(
    () => ({ payload: result.payload, style }),
    [result.payload, style],
  );
  const previewReady = canRender && !renderError && preview?.for === target;

  // Live preview (debounced). The preview is the same SVG that "Download SVG" produces.
  useEffect(() => {
    if (!canRender) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPreview(null);
      return;
    }
    let cancelled = false;
    let url: string | null = null;
    setRendering(true);
    const timer = setTimeout(async () => {
      try {
        const blob = await renderQrBlob(
          target.payload,
          target.style,
          640,
          "svg",
        );
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setPreview({ url, for: target });
        setRenderError(false);
      } catch {
        if (!cancelled) {
          setPreview(null);
          setRenderError(true);
        }
      } finally {
        if (!cancelled) setRendering(false);
      }
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (url) setTimeout(() => URL.revokeObjectURL(url!), 1000);
    };
  }, [canRender, target]);

  function updateForm<K extends QrType>(key: K, patch: Partial<FormState[K]>) {
    setForms((f) => ({ ...f, [key]: { ...f[key], ...patch } }));
    setStatus(null);
  }

  function updateStyle(patch: Partial<StyleState>) {
    setStyle((s) => ({ ...s, ...patch }));
    setStatus(null);
  }

  function onTabKey(e: KeyboardEvent<HTMLButtonElement>) {
    const idx = TYPES.indexOf(type);
    const rtl = document.documentElement.dir === "rtl";
    let next = idx;
    if (e.key === (rtl ? "ArrowLeft" : "ArrowRight"))
      next = (idx + 1) % TYPES.length;
    else if (e.key === (rtl ? "ArrowRight" : "ArrowLeft"))
      next = (idx - 1 + TYPES.length) % TYPES.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = TYPES.length - 1;
    else return;
    e.preventDefault();
    setType(TYPES[next]);
    document.getElementById(`${tabIds}-tab-${TYPES[next]}`)?.focus();
  }

  async function onLogo(file: File | undefined) {
    setLogoError(null);
    if (!file) return;
    try {
      const dataUrl = await processLogo(file);
      updateStyle({ logo: dataUrl });
    } catch (e) {
      setLogoError(msg({ key: e instanceof LogoError ? e.key : "logoLoad" }));
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function onDownload(fmt: "png" | "svg") {
    if (!canRender) return setStatus({ tone: "error", text: t.status.nothing });
    // One click = one download: ignore clicks that arrive while an export is still running
    // (a ref, because the disabled state only applies after React re-renders).
    if (downloadingRef.current) return;
    downloadingRef.current = true;
    // Timestamp of the click, in the user's local time.
    const clickedAt = new Date();
    // Renders from the current input and style (never from an older preview).
    setBusy(true);
    try {
      const px = fmt === "svg" ? 1024 : size;
      const blob = await renderQrBlob(result.payload, style, px, fmt);
      const file = downloadFileName(type, result.payload, fmt, clickedAt);
      downloadBlob(blob, file);
      setStatus({ tone: "ok", text: format(t.status.downloaded, { file }) });
      void history.add(type, forms[type], result.payload, style);
    } catch {
      setStatus({ tone: "error", text: t.status.downloadFailed });
    } finally {
      downloadingRef.current = false;
      setBusy(false);
    }
  }

  /**
   * A double or triple click on a download button is one request, not several: the extra clicks of a
   * multi-click (event.detail > 1) are ignored. Keyboard activation has detail 0 and always works.
   */
  function onDownloadClick(
    e: MouseEvent<HTMLButtonElement>,
    fmt: "png" | "svg",
  ) {
    if (e.detail > 1) return;
    void onDownload(fmt);
  }

  async function onCopy() {
    if (!canRender) return setStatus({ tone: "error", text: t.status.nothing });
    if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
      return setStatus({ tone: "error", text: t.status.copyUnsupported });
    }
    setBusy(true);
    try {
      // Pass the promise directly: Safari requires ClipboardItem to be created inside the click handler.
      const item = new ClipboardItem({
        "image/png": renderQrBlob(result.payload, style, 1024, "png"),
      });
      await navigator.clipboard.write([item]);
      setStatus({ tone: "ok", text: t.status.copied });
      void history.add(type, forms[type], result.payload, style);
    } catch {
      setStatus({ tone: "error", text: t.status.copyFailed });
    } finally {
      setBusy(false);
    }
  }

  function loadFromHistory(
    itemType: QrType,
    form: FormState[QrType],
    itemStyle: StyleState,
  ) {
    setType(itemType);
    setForms((f) => ({
      ...f,
      [itemType]: { ...emptyForms[itemType], ...form },
    }));
    setStyle({ ...defaultStyle, ...itemStyle });
    setStatus({ tone: "ok", text: h.loaded });
    document.getElementById("generator")?.scrollIntoView({ block: "start" });
  }

  const allNotices = [
    ...result.errors.map((m) => ({ tone: "error" as const, m })),
    ...quality.errors.map((m) => ({ tone: "error" as const, m })),
    ...quality.warnings.map((m) => ({ tone: "warn" as const, m })),
    ...result.notices.map((m) => ({ tone: "info" as const, m })),
  ];
  const ecl = effectiveEcl(style);

  return (
    <section
      id="generator"
      aria-labelledby="generator-heading"
      className="mx-auto max-w-6xl px-4 sm:px-6"
    >
      <h2
        id="generator-heading"
        className="mb-6 text-2xl font-semibold tracking-tight sm:text-3xl"
      >
        {t.heading}
      </h2>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(340px,400px)] lg:items-stretch">
        {/* Left column on desktop; on mobile its children interleave with the preview via `order`. */}
        <div className="contents lg:block lg:space-y-6">
          {/* ---------- Content ---------- */}
          <div className="card order-1 p-4 sm:p-6">
            <p
              id={`${tabIds}-label`}
              className="mb-3 text-sm font-medium text-muted"
            >
              {t.typeLabel}
            </p>
            <div
              role="tablist"
              aria-labelledby={`${tabIds}-label`}
              className="flex flex-wrap gap-1.5"
            >
              {TYPES.map((ty) => (
                <button
                  key={ty}
                  id={`${tabIds}-tab-${ty}`}
                  type="button"
                  role="tab"
                  aria-selected={type === ty}
                  aria-controls={`${tabIds}-panel`}
                  tabIndex={type === ty ? 0 : -1}
                  onClick={() => {
                    setType(ty);
                    setStatus(null);
                  }}
                  onKeyDown={onTabKey}
                  className={`shrink-0 rounded-lg border px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                    type === ty
                      ? "border-accent bg-accent-soft text-accent glow-ring"
                      : "border-line text-muted hover:border-line-strong hover:text-fg"
                  }`}
                >
                  {t.types[ty]}
                </button>
              ))}
            </div>

            <div
              id={`${tabIds}-panel`}
              role="tabpanel"
              aria-labelledby={`${tabIds}-tab-${type}`}
              className="mt-5 space-y-4"
            >
              {type === "url" && (
                <>
                  <TextField
                    label={t.url.label}
                    value={forms.url.url}
                    onChange={(v) => updateForm("url", { url: v })}
                    placeholder={t.url.placeholder}
                    help={t.url.help}
                    type="url"
                    inputMode="url"
                    dir="ltr"
                    maxLength={4000}
                  />
                  <details
                    open={forms.url.utmEnabled}
                    onToggle={(e) =>
                      updateForm("url", {
                        utmEnabled: (e.target as HTMLDetailsElement).open,
                      })
                    }
                    className="rounded-lg border border-line"
                  >
                    <summary className="cursor-pointer list-none rounded-lg px-4 py-3 text-sm font-medium hover:bg-soft [&::-webkit-details-marker]:hidden">
                      <span
                        className="me-2 inline-block w-4 text-accent"
                        aria-hidden="true"
                      >
                        {forms.url.utmEnabled ? "−" : "+"}
                      </span>
                      {t.url.utmToggle}
                    </summary>
                    <div className="space-y-4 border-t border-line p-4">
                      <p className="text-xs text-muted">{t.url.utmHelp}</p>
                      <div className="grid gap-4 sm:grid-cols-3">
                        <TextField
                          label={t.url.source}
                          value={forms.url.utmSource}
                          onChange={(v) => updateForm("url", { utmSource: v })}
                          placeholder={t.url.sourcePlaceholder}
                          dir="ltr"
                          maxLength={200}
                        />
                        <TextField
                          label={t.url.medium}
                          value={forms.url.utmMedium}
                          onChange={(v) => updateForm("url", { utmMedium: v })}
                          placeholder={t.url.mediumPlaceholder}
                          dir="ltr"
                          maxLength={200}
                        />
                        <TextField
                          label={t.url.campaign}
                          value={forms.url.utmCampaign}
                          onChange={(v) =>
                            updateForm("url", { utmCampaign: v })
                          }
                          placeholder={t.url.campaignPlaceholder}
                          dir="ltr"
                          maxLength={200}
                        />
                      </div>
                      <ChoiceGroup
                        legend={t.url.modeLabel}
                        value={forms.url.utmMode}
                        onChange={(v) => updateForm("url", { utmMode: v })}
                        options={[
                          { value: "keep", label: t.url.modeKeep },
                          { value: "replace", label: t.url.modeReplace },
                        ]}
                        info={{
                          label: `${t.moreInfo}: ${t.url.modeLabel}`,
                          content: t.url.modeHelp,
                        }}
                      />
                    </div>
                  </details>
                </>
              )}

              {type === "wifi" && (
                <>
                  <TextField
                    label={t.wifi.ssid}
                    value={forms.wifi.ssid}
                    onChange={(v) => updateForm("wifi", { ssid: v })}
                    maxLength={64}
                    info={{
                      label: `${t.moreInfo}: ${t.wifi.ssid}`,
                      content: t.wifi.escapeInfo,
                    }}
                  />
                  <ChoiceGroup
                    legend={t.wifi.encryption}
                    value={forms.wifi.encryption}
                    onChange={(v) => updateForm("wifi", { encryption: v })}
                    options={[
                      { value: "WPA", label: t.wifi.wpa },
                      { value: "WEP", label: t.wifi.wep },
                      { value: "nopass", label: t.wifi.none },
                    ]}
                  />
                  {forms.wifi.encryption !== "nopass" && (
                    <TextField
                      label={t.wifi.password}
                      value={forms.wifi.password}
                      onChange={(v) => updateForm("wifi", { password: v })}
                      type="password"
                      autoComplete="off"
                      maxLength={128}
                      revealLabels={{ show: t.wifi.show, hide: t.wifi.hide }}
                    />
                  )}
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={forms.wifi.hidden}
                      onChange={(e) =>
                        updateForm("wifi", { hidden: e.target.checked })
                      }
                      className="h-4 w-4 accent-[var(--accent)]"
                    />
                    {t.wifi.hidden}
                  </label>
                  <p className="text-xs text-muted">{t.wifi.help}</p>
                </>
              )}

              {type === "text" && (
                <TextField
                  label={t.text.label}
                  value={forms.text.text}
                  onChange={(v) => updateForm("text", { text: v })}
                  placeholder={t.text.placeholder}
                  multiline
                  rows={5}
                  maxLength={3000}
                />
              )}

              {type === "email" && (
                <>
                  <TextField
                    label={t.email.to}
                    value={forms.email.to}
                    onChange={(v) => updateForm("email", { to: v })}
                    type="email"
                    inputMode="email"
                    dir="ltr"
                    maxLength={254}
                    info={{
                      label: `${t.moreInfo}: ${t.email.to}`,
                      content: t.email.help,
                    }}
                  />
                  <TextField
                    label={t.email.subject}
                    value={forms.email.subject}
                    onChange={(v) => updateForm("email", { subject: v })}
                    maxLength={300}
                  />
                  <TextField
                    label={t.email.body}
                    value={forms.email.body}
                    onChange={(v) => updateForm("email", { body: v })}
                    multiline
                    rows={4}
                    maxLength={1500}
                  />
                </>
              )}

              {type === "vcard" && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField
                      label={t.vcard.firstName}
                      value={forms.vcard.firstName}
                      onChange={(v) => updateForm("vcard", { firstName: v })}
                      maxLength={100}
                    />
                    <TextField
                      label={t.vcard.lastName}
                      value={forms.vcard.lastName}
                      onChange={(v) => updateForm("vcard", { lastName: v })}
                      maxLength={100}
                    />
                    <TextField
                      label={t.vcard.organization}
                      value={forms.vcard.organization}
                      onChange={(v) => updateForm("vcard", { organization: v })}
                      maxLength={150}
                    />
                    <TextField
                      label={t.vcard.jobTitle}
                      value={forms.vcard.jobTitle}
                      onChange={(v) => updateForm("vcard", { jobTitle: v })}
                      maxLength={150}
                    />
                    <TextField
                      label={t.vcard.phone}
                      value={forms.vcard.phone}
                      onChange={(v) => updateForm("vcard", { phone: v })}
                      type="tel"
                      inputMode="tel"
                      dir="ltr"
                      maxLength={40}
                    />
                    <TextField
                      label={t.vcard.email}
                      value={forms.vcard.email}
                      onChange={(v) => updateForm("vcard", { email: v })}
                      type="email"
                      inputMode="email"
                      dir="ltr"
                      maxLength={254}
                    />
                    <TextField
                      label={t.vcard.website}
                      value={forms.vcard.website}
                      onChange={(v) => updateForm("vcard", { website: v })}
                      type="url"
                      inputMode="url"
                      dir="ltr"
                      maxLength={500}
                    />
                    <TextField
                      label={t.vcard.address}
                      value={forms.vcard.address}
                      onChange={(v) => updateForm("vcard", { address: v })}
                      maxLength={300}
                    />
                  </div>
                  <TextField
                    label={t.vcard.note}
                    value={forms.vcard.note}
                    onChange={(v) => updateForm("vcard", { note: v })}
                    multiline
                    rows={2}
                    maxLength={500}
                  />
                  <p className="text-xs text-muted">{t.vcard.help}</p>
                </>
              )}
            </div>

            {canRender && (
              <div className="mt-5 flex justify-end border-t border-line pt-4">
                <button
                  type="button"
                  onClick={(e) => onDownloadClick(e, "png")}
                  disabled={!previewReady || busy}
                  data-testid="quick-png"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-2 text-sm font-medium transition-colors hover:bg-soft disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 20 20"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <path
                      d="M10 3v10m0 0-4-4m4 4 4-4M4 16h12"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  {format(t.export.quickPng, { size })}
                </button>
              </div>
            )}
          </div>

          {/* ---------- Customize ---------- */}
          <div className="card order-3 space-y-6 p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-lg font-semibold">{t.customize.heading}</h3>
              <button
                type="button"
                onClick={() =>
                  updateStyle({
                    ...defaultStyle,
                    logo: style.logo,
                    logoSize: style.logoSize,
                  })
                }
                className="rounded-md px-3 py-1.5 text-sm text-muted hover:bg-soft hover:text-fg"
              >
                {t.customize.reset}
              </button>
            </div>

            <fieldset>
              <legend className="mb-2 text-sm font-medium">
                {t.customize.colors}
              </legend>
              <div className="flex flex-wrap items-end gap-4">
                <ColorInput
                  label={t.customize.fg}
                  value={style.fg}
                  onChange={(v) => updateStyle({ fg: v })}
                />
                <ColorInput
                  label={t.customize.bg}
                  value={style.bg}
                  onChange={(v) => updateStyle({ bg: v })}
                />
                <button
                  type="button"
                  onClick={() => updateStyle({ fg: style.bg, bg: style.fg })}
                  className="h-10 rounded-lg border border-line px-3 text-sm hover:bg-soft"
                >
                  ⇄ {t.customize.swap}
                </button>
              </div>
            </fieldset>

            <ChoiceGroup
              legend={t.customize.dots}
              value={style.dotType}
              onChange={(v) => updateStyle({ dotType: v })}
              options={DOT_TYPES.map((d) => ({
                value: d,
                label: t.customize.dotTypes[d],
              }))}
              columns="3"
            />
            <div className="grid gap-6 sm:grid-cols-2">
              <ChoiceGroup
                legend={t.customize.eyeFrame}
                value={style.eyeFrame}
                onChange={(v) => updateStyle({ eyeFrame: v })}
                options={EYE_FRAME_TYPES.map((d) => ({
                  value: d,
                  label: t.customize.eyeFrameTypes[d],
                }))}
              />
              <ChoiceGroup
                legend={t.customize.eyeCenter}
                value={style.eyeCenter}
                onChange={(v) => updateStyle({ eyeCenter: v })}
                options={EYE_CENTER_TYPES.map((d) => ({
                  value: d,
                  label: t.customize.eyeCenterTypes[d],
                }))}
              />
            </div>

            <div>
              <div className="mb-2 flex items-center gap-1">
                <h4 className="text-sm font-medium">{t.customize.logo}</h4>
                <InfoButton
                  info={logoInfo}
                  label={`${t.moreInfo}: ${t.customize.logo}`}
                />
              </div>
              <InfoPanel info={logoInfo} className="mb-2">
                {t.customize.logoInfo}
              </InfoPanel>
              <div className="flex flex-wrap items-center gap-3">
                {style.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={style.logo}
                    alt=""
                    className="h-12 w-12 rounded-md border border-line bg-white object-contain p-1"
                  />
                ) : null}
                <label className="cursor-pointer rounded-lg border border-line px-4 py-2 text-sm font-medium hover:bg-soft has-[:focus-visible]:shadow-[var(--glow-focus)]">
                  {t.customize.logoUpload}
                  <input
                    ref={fileRef}
                    type="file"
                    accept={LOGO_ACCEPT.join(",")}
                    className="sr-only"
                    onChange={(e) => onLogo(e.target.files?.[0])}
                  />
                </label>
                {style.logo ? (
                  <button
                    type="button"
                    onClick={() => updateStyle({ logo: null })}
                    className="rounded-lg px-3 py-2 text-sm text-muted hover:bg-soft hover:text-fg"
                  >
                    {t.customize.logoRemove}
                  </button>
                ) : null}
              </div>
              <p className="mt-2 text-xs text-muted">{t.customize.logoHelp}</p>
              {logoError ? (
                <p role="alert" className="mt-2 text-sm text-danger">
                  {logoError}
                </p>
              ) : null}
              {style.logo ? (
                <div className="mt-4">
                  <ChoiceGroup<LogoSize>
                    legend={t.customize.logoSize}
                    value={style.logoSize}
                    onChange={(v) => updateStyle({ logoSize: v })}
                    options={(["small", "medium", "large"] as const).map(
                      (s) => ({ value: s, label: t.customize.logoSizes[s] }),
                    )}
                  />
                </div>
              ) : null}
            </div>

            <div>
              <div className="mb-1.5 flex items-center gap-1">
                <label
                  htmlFor={`${tabIds}-ecl`}
                  className="block text-sm font-medium"
                >
                  {t.customize.ecl}
                </label>
                <InfoButton
                  info={eclInfo}
                  label={`${t.moreInfo}: ${t.customize.ecl}`}
                />
              </div>
              <InfoPanel info={eclInfo} className="mb-2">
                {t.customize.eclHelp}
              </InfoPanel>
              <select
                id={`${tabIds}-ecl`}
                value={ecl}
                disabled={!!style.logo}
                onChange={(e) => updateStyle({ ecl: e.target.value as Ecl })}
                className="field max-w-xs disabled:opacity-70"
                aria-describedby={style.logo ? `${tabIds}-ecl-help` : undefined}
              >
                {(["L", "M", "Q", "H"] as const).map((l) => (
                  <option key={l} value={l}>
                    {t.customize.eclOptions[l]}
                  </option>
                ))}
              </select>
              {style.logo ? (
                <p
                  id={`${tabIds}-ecl-help`}
                  className="mt-1.5 text-xs text-muted"
                >
                  {t.customize.eclLocked}
                </p>
              ) : null}
            </div>
          </div>

          {/* ---------- History ---------- */}
          <div className="order-4">
            <HistoryPanel
              h={h}
              typeLabels={t.types}
              api={history}
              onLoad={loadFromHistory}
              moreInfo={t.moreInfo}
            />
          </div>
        </div>

        {/* ---------- Preview & export ---------- */}
        <div className="order-2 lg:row-span-1">
          <div className="card space-y-5 p-4 sm:p-6 lg:sticky lg:top-20">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">{t.preview.heading}</h3>
              <span className="text-xs text-muted" aria-live="polite">
                {rendering && canRender ? t.preview.rendering : ""}
              </span>
            </div>

            <div className="mx-auto aspect-square w-full max-w-[320px] overflow-hidden rounded-xl border border-line bg-white">
              {preview && canRender ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={preview.url}
                  alt={t.preview.alt}
                  width={320}
                  height={320}
                  className="h-full w-full"
                  data-testid="qr-preview"
                />
              ) : (
                <div className="flex h-full items-center justify-center p-6 text-center text-sm text-neutral-500">
                  {renderError ? t.status.renderFailed : t.preview.empty}
                </div>
              )}
            </div>

            {allNotices.length > 0 && (
              <ul className="space-y-2" aria-live="polite">
                {allNotices.map((n, i) => (
                  <Notice key={`${n.m.key}-${i}`} tone={n.tone}>
                    {msg(n.m)}
                  </Notice>
                ))}
              </ul>
            )}

            {result.payload && canRender ? (
              <details className="rounded-lg border border-line text-sm">
                <summary className="cursor-pointer px-3 py-2 font-medium hover:bg-soft">
                  {t.preview.contentHeading}
                </summary>
                <div className="border-t border-line p-3">
                  <pre
                    dir="ltr"
                    className="max-h-48 overflow-auto font-mono text-xs break-all whitespace-pre-wrap"
                    data-testid="qr-payload"
                  >
                    {result.payload}
                  </pre>
                  <p className="mt-2 text-xs text-muted">
                    {format(t.preview.bytes, {
                      bytes: quality.bytes,
                      max: quality.capacity,
                    })}
                  </p>
                </div>
              </details>
            ) : null}

            <div className="space-y-3 border-t border-line pt-5">
              <ChoiceGroup
                legend={t.export.size}
                value={String(size)}
                onChange={(v) => setSize(Number(v))}
                options={PNG_SIZES.map((s) => ({
                  value: String(s),
                  label: `${s} px`,
                }))}
                columns="3"
                ltrLabels
              />
              <button
                type="button"
                onClick={(e) => onDownloadClick(e, "png")}
                disabled={!canRender || busy}
                className="btn-primary w-full rounded-lg px-4 py-3 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
              >
                {t.export.png}
              </button>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex min-w-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={(e) => onDownloadClick(e, "svg")}
                    disabled={!canRender || busy}
                    className="min-w-0 flex-1 rounded-lg border border-line-strong px-3 py-2.5 text-sm font-medium hover:bg-soft disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {t.export.svg}
                  </button>
                  <InfoButton
                    info={svgInfo}
                    label={`${t.moreInfo}: ${t.export.svg}`}
                  />
                </div>
                <button
                  type="button"
                  onClick={onCopy}
                  disabled={!canRender || busy}
                  className="rounded-lg border border-line-strong px-4 py-2.5 text-sm font-medium hover:bg-soft disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {t.export.copy}
                </button>
              </div>
              <p
                role="status"
                aria-live="polite"
                className={`min-h-5 text-sm ${status?.tone === "error" ? "text-danger" : "text-ok"}`}
              >
                {status?.text ?? ""}
              </p>
              <InfoPanel info={svgInfo}>{t.export.svgNote}</InfoPanel>
              <p className="rounded-lg bg-accent-soft px-3 py-2 text-xs text-fg">
                {t.preview.scanReminder}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ColorInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const id = useId();
  const [text, setText] = useState(value);
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    setPrev(value);
    setText(value);
  }
  return (
    <div>
      <label htmlFor={`${id}-hex`} className="mb-1.5 block text-xs text-muted">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={label}
          className="h-10 w-12 cursor-pointer rounded-lg border border-line-strong bg-transparent p-1"
        />
        <input
          id={`${id}-hex`}
          value={text}
          dir="ltr"
          maxLength={7}
          spellCheck={false}
          onChange={(e) => {
            const v = e.target.value.trim();
            setText(v);
            if (/^#[0-9a-f]{6}$/i.test(v)) onChange(v.toLowerCase());
          }}
          className="field w-28 font-mono text-sm"
        />
      </div>
    </div>
  );
}
