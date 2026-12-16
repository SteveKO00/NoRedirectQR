import Link from "next/link";
import { CollapsibleSection } from "@/components/content/Collapsible";
import { JsonLd } from "@/components/content/JsonLd";
import { QrGenerator } from "@/components/generator/QrGenerator";
import { getDictionary } from "@/lib/i18n/dictionaries";
import {
  LANDING_LAST_UPDATED,
  landingPages,
  landingUi,
  type LandingPage as Page,
  type LandingSection,
} from "@/lib/landing/pages";
import { SITE_NAME, SITE_URL } from "@/lib/site";

function Check() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className="mt-1 h-4 w-4 shrink-0 text-accent"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
    >
      <path d="m4.5 10.5 3.5 3.5 7.5-8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Section({ s, id }: { s: LandingSection; id: string }) {
  return (
    <CollapsibleSection id={id} heading={s.heading} size="md">
      {s.paragraphs?.length ? (
        <div className="prose-block mt-3">
          {s.paragraphs.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      ) : null}
      {s.items?.length ? (
        s.ordered ? (
          <ol className="mt-4 space-y-3">
            {s.items.map((it, i) => (
              <li key={it} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent"
                >
                  {i + 1}
                </span>
                <span>{it}</span>
              </li>
            ))}
          </ol>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {s.items.map((it) => (
              <li key={it} className="flex gap-2.5">
                <Check />
                <span>{it}</span>
              </li>
            ))}
          </ul>
        )
      ) : null}
      {s.after?.map((p) => (
        <p key={p} className="mt-4">
          {p}
        </p>
      ))}
      {s.links?.length ? (
        <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1">
          {s.links.map((l) => (
            <Link key={l.href} href={l.href} className="text-accent underline underline-offset-2">
              {l.label}
            </Link>
          ))}
        </p>
      ) : null}
    </CollapsibleSection>
  );
}

/** English-only landing or guide page: hero, embedded generator, article content, FAQ and related pages. */
export async function LandingPage({ page }: { page: Page }) {
  const dict = await getDictionary("en");
  const url = `${SITE_URL}/${page.slug}`;
  const related = landingPages.filter((p) => p.slug !== page.slug);
  const isGuide = page.kind === "guide";
  const updatedLabel = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(`${LANDING_LAST_UPDATED}T00:00:00Z`),
  );
  const publisher = { "@type": "Organization", name: SITE_NAME, url: SITE_URL };

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: landingUi.home, item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: page.navLabel, item: url },
      ],
    },
    isGuide
      ? {
          "@context": "https://schema.org",
          "@type": "Article",
          headline: page.h1,
          description: page.description,
          url,
          inLanguage: "en",
          datePublished: LANDING_LAST_UPDATED,
          dateModified: LANDING_LAST_UPDATED,
          author: publisher,
          publisher,
          image: `${SITE_URL}/og.png`,
        }
      : {
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: SITE_NAME,
          url,
          description: page.description,
          applicationCategory: "UtilitiesApplication",
          operatingSystem: "Any (web browser)",
          browserRequirements: "Requires JavaScript",
          inLanguage: "en",
          isAccessibleForFree: true,
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      inLanguage: "en",
      mainEntity: page.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];

  const article = (
    <article className="mx-auto mt-16 max-w-3xl space-y-6 px-4 sm:px-6" data-testid="landing-content">
      {page.sections.map((s, i) => (
        <Section key={s.heading} s={s} id={`section-${i + 1}-heading`} />
      ))}
    </article>
  );

  return (
    <>
      <JsonLd data={structuredData} />

      <section className="relative overflow-hidden">
        <div aria-hidden="true" className="hero-aura pointer-events-none absolute inset-0" />
        <div aria-hidden="true" className="hero-grid pointer-events-none absolute inset-0" />
        <div className="relative mx-auto max-w-6xl px-4 pt-8 pb-10 sm:px-6 sm:pt-12 sm:pb-14">
          <nav aria-label="Breadcrumb" className="text-sm text-muted">
            <ol className="flex flex-wrap items-center gap-1.5">
              <li>
                <Link href="/" className="hover:text-fg">
                  {landingUi.home}
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page" className="text-fg">
                {page.navLabel}
              </li>
            </ol>
          </nav>
          <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-line bg-elev px-3 py-1 text-xs font-medium text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_8px_var(--accent)]" aria-hidden="true" />
            {page.eyebrow}
          </p>
          <h1 className="mt-4 max-w-3xl text-3xl leading-tight font-bold tracking-tight text-balance sm:text-5xl">{page.h1}</h1>
          <p className="text-gradient mt-4 max-w-2xl text-lg font-semibold text-balance sm:text-xl">{page.lead}</p>
          <div className="mt-7">
            <a
              href="#generator"
              className="btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-3 font-semibold transition-colors"
            >
              {landingUi.cta}
              <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 10h12m0 0-4-4m4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </a>
          </div>
          <p className="mt-5 max-w-3xl text-xs text-muted">{landingUi.caveat}</p>
        </div>
      </section>

      {/* A guide answers the problem first; a landing page leads with the tool. */}
      {isGuide ? article : null}
      <div className={isGuide ? "mt-16" : undefined}>
        <QrGenerator t={dict.generator} h={dict.history} />
      </div>
      {isGuide ? null : article}

      <div className={`mx-auto max-w-3xl space-y-12 px-4 sm:px-6 ${isGuide ? "mt-16" : "mt-6"}`}>
        {/* Like the home page: the FAQ block opens to list the questions; each question then opens on its own. */}
        <CollapsibleSection id="faq-heading" heading={landingUi.faqHeading} sectionId="faq" size="md">
          <div className="mt-6 space-y-3">
            {page.faq.map((f) => (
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

        <nav aria-labelledby="related-heading">
          <h2 id="related-heading" className="text-2xl font-semibold tracking-tight">
            {landingUi.related}
          </h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-3">
            {related.map((p) => (
              <li key={p.slug}>
                <Link href={`/${p.slug}`} className="card glow-card block h-full p-4 font-medium">
                  {p.navLabel}
                  <span className="mt-1 block text-sm font-normal text-muted">{p.lead}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <p className="text-xs text-muted">
          {landingUi.updated}: <time dateTime={LANDING_LAST_UPDATED}>{updatedLabel}</time>
        </p>
      </div>
    </>
  );
}
