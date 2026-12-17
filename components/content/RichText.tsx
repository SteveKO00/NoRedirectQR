import { Fragment } from "react";

/** YouTube's play-button mark, used only to link to the owner's channel. */
function YouTubeIcon() {
  return (
    <svg
      viewBox="0 0 28 20"
      className="h-[1.05em] w-auto shrink-0"
      aria-hidden="true"
    >
      <rect width="28" height="20" rx="5.5" fill="#FF0000" />
      <path d="M11.2 5.6v8.8l7.6-4.4z" fill="#fff" />
    </svg>
  );
}

function YouTubeLink({ href }: { href: string }) {
  const channel = href
    .replace(/^https:\/\/(www\.)?youtube\.com\/@?/, "")
    .replace(/\/+$/, "");
  return (
    <a
      href={href}
      className="mx-0.5 inline-flex items-center gap-1.5 rounded-full border border-line bg-soft px-2.5 py-0.5 align-middle text-[0.95em] font-medium text-fg no-underline transition-colors hover:border-[#FF0000] hover:text-[#FF0000]"
      rel="noopener noreferrer"
      target="_blank"
      dir="ltr"
      title={`YouTube: ${channel}`}
    >
      <YouTubeIcon />
      <span>{channel}</span>
    </a>
  );
}

/**
 * Renders plain text and turns bare https:// URLs into links. A YouTube channel URL becomes a small
 * badge with the YouTube icon. No HTML from translations is trusted.
 */
export function RichText({ text }: { text: string }) {
  const parts = text.split(/(https:\/\/[^\s)]+[^\s).,;])/g);
  return (
    <>
      {parts.map((p, i) =>
        /^https:\/\/(www\.)?youtube\.com\//.test(p) ? (
          <YouTubeLink key={i} href={p} />
        ) : /^https:\/\//.test(p) ? (
          <a
            key={i}
            href={p}
            className="break-all text-accent underline underline-offset-2"
            rel="noopener noreferrer"
            target="_blank"
            dir="ltr"
          >
            {p}
          </a>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}
