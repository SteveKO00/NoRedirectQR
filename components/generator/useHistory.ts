"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  clearHistory,
  HISTORY_ENABLED_KEY,
  HISTORY_LIMIT,
  HISTORY_LOGO_MAX,
  HISTORY_SECRETS_KEY,
  loadHistory,
  makeLabel,
  readFlag,
  saveHistory,
  storageAvailable,
  writeFlag,
  type HistoryItem,
  type SaveResult,
} from "@/lib/history";
import { shrinkDataUrl } from "@/lib/qr/logo";
import type { FormState, QrType, WifiForm } from "@/lib/qr/payload";
import type { StyleState } from "@/lib/qr/style";

export interface HistoryApi {
  available: boolean;
  enabled: boolean;
  saveSecrets: boolean;
  items: HistoryItem[];
  lastResult: SaveResult | null;
  setEnabled: (v: boolean) => void;
  setSaveSecrets: (v: boolean) => void;
  add: (type: QrType, form: FormState[QrType], payload: string, style: StyleState) => Promise<void>;
  remove: (id: string) => void;
  clear: () => void;
}

export function useHistory(): HistoryApi {
  const [available, setAvailable] = useState(true);
  const [enabled, setEnabledState] = useState(false);
  const [saveSecrets, setSaveSecretsState] = useState(false);
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [lastResult, setLastResult] = useState<SaveResult | null>(null);
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    const ok = storageAvailable();
    /* eslint-disable react-hooks/set-state-in-effect */
    setAvailable(ok);
    if (!ok) return;
    const on = readFlag(HISTORY_ENABLED_KEY);
    setEnabledState(on);
    setSaveSecretsState(readFlag(HISTORY_SECRETS_KEY));
    setItems(on ? loadHistory() : []);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const persist = useCallback((next: HistoryItem[]) => {
    const res = saveHistory(next);
    setLastResult(res);
    if (res === "ok") {
      itemsRef.current = next;
      setItems(next);
    }
    return res;
  }, []);

  const setEnabled = useCallback((v: boolean) => {
    writeFlag(HISTORY_ENABLED_KEY, v);
    setEnabledState(v);
    if (!v) {
      // Turning history off deletes everything, including the Wi-Fi password preference.
      clearHistory();
      writeFlag(HISTORY_SECRETS_KEY, false);
      setSaveSecretsState(false);
      setItems([]);
    }
    setLastResult(null);
  }, []);

  const setSaveSecrets = useCallback(
    (v: boolean) => {
      writeFlag(HISTORY_SECRETS_KEY, v);
      setSaveSecretsState(v);
      if (!v) {
        // Remove passwords that were stored while the option was on.
        const stripped = itemsRef.current.map((it) => {
          if (it.type !== "wifi") return it;
          const f = it.form as WifiForm;
          if (!f.password) return it;
          return { ...it, form: { ...f, password: "" }, payload: "", passwordOmitted: true };
        });
        persist(stripped);
      }
    },
    [persist],
  );

  const add = useCallback(
    async (type: QrType, form: FormState[QrType], payload: string, style: StyleState) => {
      if (!enabled) return;
      let storedForm = { ...form };
      let storedPayload = payload;
      let passwordOmitted = false;
      if (type === "wifi" && !saveSecrets && (form as WifiForm).password) {
        storedForm = { ...(form as WifiForm), password: "" };
        storedPayload = ""; // the WIFI: payload contains the password
        passwordOmitted = true;
      }
      const storedStyle: StyleState = { ...style };
      let logoOmitted = false;
      if (style.logo && style.logo.length > HISTORY_LOGO_MAX) {
        try {
          const small = await shrinkDataUrl(style.logo, 256);
          if (small.length <= HISTORY_LOGO_MAX) storedStyle.logo = small;
          else {
            storedStyle.logo = null;
            logoOmitted = true;
          }
        } catch {
          storedStyle.logo = null;
          logoOmitted = true;
        }
      }
      const label = makeLabel(type, form, payload);
      const key = (it: { type: QrType; label: string; payload: string }) =>
        `${it.type}|${it.type === "wifi" ? it.label : it.payload}`;
      const item: HistoryItem = {
        id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        createdAt: Date.now(),
        type,
        label,
        payload: storedPayload,
        form: storedForm,
        style: storedStyle,
        passwordOmitted,
        logoOmitted,
      };
      const next = [item, ...itemsRef.current.filter((it) => key(it) !== key({ type, label, payload }))].slice(
        0,
        HISTORY_LIMIT,
      );
      persist(next);
    },
    [enabled, saveSecrets, persist],
  );

  const remove = useCallback((id: string) => persist(itemsRef.current.filter((it) => it.id !== id)), [persist]);

  const clear = useCallback(() => {
    clearHistory();
    itemsRef.current = [];
    setItems([]);
    setLastResult(null);
  }, []);

  return { available, enabled, saveSecrets, items, lastResult, setEnabled, setSaveSecrets, add, remove, clear };
}
