import { Fragment } from "react";

/** Renders plain text and turns bare https:// URLs into links. No HTML from translations is trusted. */
export function RichText({ text }: { text: string }) {
  const parts = text.split(/(https:\/\/[^\s)]+[^\s).,;])/g);
  return (
    <>
      {parts.map((p, i) =>
        /^https:\/\//.test(p) ? (
          <a key={i} href={p} className="break-all text-accent underline underline-offset-2" rel="noopener noreferrer" target="_blank" dir="ltr">
            {p}
          </a>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}
