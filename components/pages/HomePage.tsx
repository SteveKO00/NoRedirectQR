import { AdSlot } from "@/components/ads/AdSlot";
import { JsonLd } from "@/components/content/JsonLd";
import { GlowToggleCard } from "@/components/content/GlowToggleCard";
import { DonationSection } from "@/components/donate/DonationSection";
import { QrGenerator } from "@/components/generator/QrGenerator";
import { localeInfo, localePath, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { adsense, donations, SITE_NAME, SITE_URL } from "@/lib/site";
import type { ReactNode } from "react";

/** Chevron that points down when closed and up when the parent <details> (class "group") is open. */
function Chevron({ className = "" }: { className?: string }) {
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
 */
function CollapsibleSection({
  id,
  heading,
  children,
  sectionId,
}: {
  id: string;
  heading: string;
  children: ReactNode;
  sectionId?: string;
}) {
  return (
    <section id={sectionId} aria-labelledby={id} className={sectionId ? "scroll-mt-20" : undefined}>
      <details className="group">
        <summary className="ix-text flex cursor-pointer list-none items-center justify-between gap-4 rounded-xl py-1 [&::-webkit-details-marker]:hidden">
          <h2 id={id} className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {heading}
          </h2>
          <Chevron className="h-6 w-6" />
        </summary>
        {children}
      </details>
    </section>
  );
}

/** Inserts line-break opportunities after "?" and before "&" in URL-like text, without changing the text. */
function breakAtSeparators(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  text.split(/(?=&)|(?<=\?)/).forEach((part, i) => {
    if (i > 0) out.push(<wbr key={`w${i}`} />);
    out.push(part);
  });
  return out;
}

export async function HomePage({ locale }: { locale: Locale }) {
  const dict = await getDictionary(locale);
  const c = dict.content;
  const url = `${SITE_URL}${localePath(locale)}`;

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: SITE_NAME,
      url,
      description: dict.meta.homeDescription,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any (web browser)",
      browserRequirements: "Requires JavaScript",
      inLanguage: localeInfo[locale].tag,
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      featureList: Object.values(dict.generator.types),
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      inLanguage: localeInfo[locale].tag,
      mainEntity: c.faq.items.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ];

  return (
    <>
      <JsonLd data={structuredData} />

      {/* ---------- Hero ---------- */}
      <section className="relative overflow-hidden">
        <div aria-hidden="true" className="hero-aura pointer-events-none absolute inset-0" />
        <div aria-hidden="true" className="hero-grid pointer-events-none absolute inset-0" />
        <div className="relative mx-auto max-w-6xl px-4 pt-10 pb-10 sm:px-6 sm:pt-16 sm:pb-14">
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-elev px-3 py-1 text-xs font-medium text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_8px_var(--accent)]" aria-hidden="true" />
            {dict.hero.eyebrow}
          </p>
          <h1 className="mt-4 max-w-3xl text-3xl leading-tight font-bold tracking-tight text-balance sm:text-5xl">
            {dict.hero.title}
          </h1>
          <details className="group mt-4 max-w-4xl">
            <summary className="ix-text inline-flex max-w-2xl cursor-pointer list-none items-start gap-2 rounded-lg text-lg text-balance sm:text-xl [&::-webkit-details-marker]:hidden">
              <span className="text-gradient font-semibold">{dict.hero.tagline}</span>
              <Chevron className="mt-1 sm:mt-1.5" />
            </summary>
            <ul className="mt-6 grid max-w-4xl gap-3 sm:grid-cols-3">
              {dict.hero.points.map((p) => (
                <li key={p} className="flex gap-2 text-sm text-muted">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 20 20"
                    className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                  >
                    <path d="m4.5 10.5 3.5 3.5 7.5-8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </details>
          <div className="mt-7 flex flex-wrap items-center gap-4">
            <a
              href="#generator"
              className="btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-3 font-semibold transition-colors"
            >
              {dict.hero.cta}
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                className="h-4 w-4 rtl:rotate-180"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M4 10h12m0 0-4-4m4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </a>
          </div>
          <p className="mt-5 max-w-3xl text-xs text-muted">{dict.hero.caveat}</p>
        </div>
      </section>

      <QrGenerator t={dict.generator} h={dict.history} />

      <AdSlot client={adsense.client} slot={adsense.slotTool} label={dict.ads.label} />

      {/* ---------- Guide ---------- */}
      <div id="guide" className="mx-auto mt-20 max-w-4xl scroll-mt-20 space-y-6 px-4 sm:px-6">
        <CollapsibleSection id="compare-heading" heading={c.comparison.heading}>
          <p className="mt-3 text-muted">{c.comparison.intro}</p>
          {/* One table on every screen size; on narrow screens the card scrolls horizontally. */}
          <div className="card glow-card mt-6 overflow-x-auto" tabIndex={0} role="region" aria-labelledby="compare-heading">
            <table className="w-full min-w-[560px] text-start text-sm">
              <thead>
                <tr className="border-b border-line bg-soft">
                  {c.comparison.headers.map((hd, i) => (
                    <th
                      key={i}
                      scope="col"
                      className={
                        i === 1
                          ? "static-col border-x-2 border-t-2 bg-accent-soft px-4 py-3 text-start font-semibold text-accent"
                          : "px-4 py-3 text-start font-semibold"
                      }
                    >
                      {i === 1 ? (
                        <span className="inline-flex items-center gap-1.5">
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 20 20"
                            className="h-4 w-4 shrink-0"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.4"
                          >
                            <path d="m4.5 10.5 3.5 3.5 7.5-8" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                          {hd}
                        </span>
                      ) : (
                        hd
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {c.comparison.rows.map((row, r) => (
                  <tr key={row[0]} className="border-b border-line last:border-0">
                    <th scope="row" className="px-4 py-3 text-start align-top font-medium">
                      {row[0]}
                    </th>
                    <td
                      className={`static-col border-x-2 bg-accent-soft px-4 py-3 align-top font-medium ${
                        r === c.comparison.rows.length - 1 ? "border-b-2" : ""
                      }`}
                    >
                      {row[1]}
                    </td>
                    <td className="px-4 py-3 align-top text-muted">{row[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-6">{c.comparison.conclusion}</p>
        </CollapsibleSection>

        <CollapsibleSection id="testing-heading" heading={c.testing.heading}>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2">
            {c.testing.steps.map((s, i) => (
              <li key={s.title}>
                <GlowToggleCard className="p-5">
                  <span className="flex items-center gap-3 font-semibold">
                    <span
                      aria-hidden="true"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm text-accent"
                    >
                      {i + 1}
                    </span>
                    {s.title}
                  </span>
                  <span className="mt-2 block text-sm text-muted">{s.text}</span>
                </GlowToggleCard>
              </li>
            ))}
          </ol>
        </CollapsibleSection>
      </div>

      <AdSlot client={adsense.client} slot={adsense.slotContent} label={dict.ads.label} />

      <div className="mx-auto mt-6 max-w-4xl space-y-6 px-4 sm:px-6">
        <CollapsibleSection id="utm-heading" heading={c.utm.heading}>
          <div className="prose-block mt-4">
            {c.utm.paragraphs.map((p) => (
              <p key={p}>{breakAtSeparators(p)}</p>
            ))}
          </div>
          <figure className="card mt-6 p-4">
            <figcaption className="text-xs font-medium text-muted">{c.utm.exampleLabel}</figcaption>
            {/* Breaks only after "?" and before "&"; scrolls horizontally instead of splitting a parameter. */}
            <pre
              dir="ltr"
              className="mt-2 overflow-x-auto font-mono text-sm whitespace-pre-wrap [overflow-wrap:normal] [word-break:normal]"
            >
              <code>{breakAtSeparators("https://example.com/menu?utm_source=flyer&utm_medium=qr&utm_campaign=spring_sale")}</code>
            </pre>
          </figure>
        </CollapsibleSection>

        {/* The FAQ block opens to show its questions; each question then opens on its own (owner's request). */}
        <CollapsibleSection id="faq-heading" heading={c.faq.heading} sectionId="faq">
          <div className="mt-6 space-y-3">
            {c.faq.items.map((f) => (
              <details key={f.q} className="faq-item card group/faq p-0">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-4 rounded-2xl px-5 py-4 font-medium [&::-webkit-details-marker]:hidden">
                  <h3 className="text-base">{f.q}</h3>
                  <span aria-hidden="true" className="mt-0.5 text-accent transition-transform group-open/faq:rotate-45">
                    +
                  </span>
                </summary>
                <p className="px-5 pb-5 text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </CollapsibleSection>

        <div className="pt-10">
          {donations.mode !== "off" && (
            <DonationSection
              t={dict.donate}
              mode={donations.mode}
              clientId={donations.paypalClientId}
              paypalMeHandle={donations.paypalMeHandle}
            />
          )}
        </div>
      </div>
    </>
  );
}
