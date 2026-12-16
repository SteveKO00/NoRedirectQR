"use client";

import { useEffect } from "react";

/**
 * When the URL hash points to an element marked `data-open-on-hash` (e.g. #guides, #faq), opens its top-level
 * <details> so the section's content is visible: the FAQ block shows its questions (each question stays closed).
 * Runs on page load and whenever an in-page link is followed, including a click on the hash that is already active.
 */
export function HashSectionOpener() {
  useEffect(() => {
    function open(initial: boolean) {
      const id = decodeURIComponent(location.hash.slice(1));
      if (!id) return;
      const target = document.getElementById(id);
      if (!target || !target.hasAttribute("data-open-on-hash")) return;
      const all = [...target.querySelectorAll("details"), ...(target instanceof HTMLDetailsElement ? [target] : [])];
      // Top-level only: a <details> whose nearest <details> ancestor is outside the target.
      for (const d of all) {
        const parent = d.parentElement?.closest("details");
        if (!parent || !target.contains(parent)) d.open = true;
      }
      // On load the browser scrolled before the content opened; align again once it has.
      if (initial) requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
    }
    function onClick(e: MouseEvent) {
      const a = (e.target as Element | null)?.closest?.("a[href*='#']");
      if (!(a instanceof HTMLAnchorElement)) return;
      // The mobile menu is a <details> in the header: close it once a link in it is followed.
      const menu = a.closest("header details");
      if (menu instanceof HTMLDetailsElement) menu.open = false;
      if (a.pathname !== location.pathname || a.origin !== location.origin) return;
      // Let the browser update the hash and scroll first.
      setTimeout(() => open(false), 0);
    }
    const onHash = () => open(false);
    open(true);
    window.addEventListener("hashchange", onHash);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("hashchange", onHash);
      document.removeEventListener("click", onClick);
    };
  }, []);
  return null;
}
