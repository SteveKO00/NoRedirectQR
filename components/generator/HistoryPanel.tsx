"use client";

import type { Dictionary } from "@/lib/i18n/types";
import type { FormState, QrType } from "@/lib/qr/payload";
import type { StyleState } from "@/lib/qr/style";
import { Toggle } from "./fields";
import type { HistoryApi } from "./useHistory";

export type { HistoryApi };

export function HistoryPanel({
  h,
  typeLabels,
  api,
  onLoad,
  moreInfo,
}: {
  moreInfo: string;
  h: Dictionary["history"];
  typeLabels: Dictionary["generator"]["types"];
  api: HistoryApi;
  onLoad: (type: QrType, form: FormState[QrType], style: StyleState) => void;
}) {
  return (
    <section aria-labelledby="history-heading" className="card space-y-4 p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 id="history-heading" className="text-lg font-semibold">
          {h.heading}
        </h3>
        {api.enabled && api.items.length > 0 ? (
          <span className="text-xs text-muted">{api.items.length}/10</span>
        ) : null}
      </div>

      {!api.available ? (
        <p className="text-sm text-muted">{h.unavailable}</p>
      ) : (
        <>
          <Toggle
            label={h.enable}
            checked={api.enabled}
            onChange={api.setEnabled}
            help={
              <>
                <p>{h.descriptionShort}</p>
                <p className="mt-1 font-medium text-warn">{h.sharedWarning}</p>
              </>
            }
            info={{ label: `${moreInfo}: ${h.enable}`, content: h.description }}
          />
          {api.enabled ? (
            <Toggle label={h.saveSecrets} checked={api.saveSecrets} onChange={api.setSaveSecrets} help={h.saveSecretsHelp} />
          ) : null}

          {api.lastResult === "full" ? (
            <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
              {h.storageFull}
            </p>
          ) : null}
          {api.lastResult === "unavailable" ? (
            <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
              {h.unavailable}
            </p>
          ) : null}

          {api.enabled ? (
            api.items.length === 0 ? (
              <p className="text-sm text-muted">{h.empty}</p>
            ) : (
              <>
                <ul aria-label={h.listLabel} className="divide-y divide-line rounded-lg border border-line">
                  {api.items.map((it) => (
                    <li key={it.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium" dir="auto">
                          {it.label || "—"}
                        </p>
                        <p className="text-xs text-muted">
                          {typeLabels[it.type]} · {new Date(it.createdAt).toLocaleString()}
                          {it.passwordOmitted ? ` · ${h.passwordNotSaved}` : ""}
                          {it.logoOmitted ? ` · ${h.logoNotSaved}` : ""}
                        </p>
                      </div>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => onLoad(it.type, it.form, it.style)}
                          className="rounded-md px-2.5 py-1.5 text-sm font-medium text-accent hover:bg-accent-soft"
                        >
                          {h.load}
                        </button>
                        <button
                          type="button"
                          onClick={() => api.remove(it.id)}
                          className="rounded-md px-2.5 py-1.5 text-sm text-muted hover:bg-soft hover:text-fg"
                        >
                          {h.delete}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(h.clearConfirm)) api.clear();
                  }}
                  className="rounded-md px-3 py-1.5 text-sm text-danger hover:bg-danger-soft"
                >
                  {h.clearAll}
                </button>
              </>
            )
          ) : null}
        </>
      )}
    </section>
  );
}
