"use client";

import { useEffect, useRef } from "react";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

/**
 * A responsive display ad unit. Renders nothing unless both a publisher ID and a slot ID are
 * configured, so no fake placeholder is ever shown. Space is reserved to limit layout shift.
 */
export function AdSlot({ client, slot, label }: { client: string; slot: string; label: string }) {
  const ref = useRef<HTMLModElement>(null);

  useEffect(() => {
    if (!client || !slot || !ref.current || ref.current.dataset.adsbygoogleStatus) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      /* blocked by an extension or not yet approved: leave the space empty */
    }
  }, [client, slot]);

  if (!client || !slot) return null;
  return (
    <aside aria-label={label} className="mx-auto my-16 max-w-4xl px-4 sm:px-6">
      <p className="mb-2 text-center text-[11px] uppercase tracking-[0.14em] text-muted">{label}</p>
      <div className="ad-unit overflow-hidden rounded-xl border border-dashed border-line">
        <ins
          ref={ref}
          className="adsbygoogle"
          style={{ display: "block" }}
          data-ad-client={client}
          data-ad-slot={slot}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </div>
    </aside>
  );
}
