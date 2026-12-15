"use client";

import { useState, type ReactNode } from "react";

/**
 * A card that lights up when tapped/clicked and turns off on the next tap (purely visual highlight).
 * It is a real <button aria-pressed>, so it also toggles with Enter/Space and announces its state.
 * Content is server-rendered as usual (client components are pre-rendered to HTML).
 */
export function GlowToggleCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  const [on, setOn] = useState(false);
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => setOn((v) => !v)}
      className={`card block h-full w-full cursor-pointer text-start ${on ? "glow-on" : ""} ${className}`}
    >
      {children}
    </button>
  );
}
