import type { ReactNode } from "react";

/** Chevron that points down when closed and up when the parent <details> (class "group") is open. */
export function Chevron({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className={`h-5 w-5 shrink-0 text-accent transition-transform group-open:rotate-180 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="m5 7.5 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Independently collapsible content section (native <details>, closed by default).
 * The content stays in the server-rendered HTML; the heading lives inside <summary>, so the
 * toggle is keyboard accessible and screen readers announce its expanded/collapsed state.
 * With `sectionId`, the section is a navigation target that opens when its #hash is visited (HashSectionOpener).
 */
export function CollapsibleSection({
  id,
  heading,
  children,
  sectionId,
  size = "lg",
}: {
  id: string;
  heading: string;
  children: ReactNode;
  sectionId?: string;
  size?: "lg" | "md";
}) {
  return (
    <section id={sectionId} aria-labelledby={id} data-open-on-hash={sectionId ? "" : undefined}>
      <details className="group">
        <summary className="ix-text flex cursor-pointer list-none items-center justify-between gap-4 rounded-xl py-1 [&::-webkit-details-marker]:hidden">
          <h2 id={id} className={`font-semibold tracking-tight ${size === "lg" ? "text-2xl sm:text-3xl" : "text-2xl"}`}>
            {heading}
          </h2>
          <Chevron className="h-6 w-6" />
        </summary>
        {children}
      </details>
    </section>
  );
}
