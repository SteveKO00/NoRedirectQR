import { JsonLd } from "@/components/content/JsonLd";
import { RichText } from "@/components/content/RichText";
import { localeInfo, localePath, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { format } from "@/lib/i18n/format";
import { CONTENT_LAST_UPDATED, owner, SITE_NAME, SITE_URL } from "@/lib/site";

interface Section {
  title: string;
  paragraphs: string[];
  items?: string[];
  after?: string;
}

function PageShell({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: React.ReactNode;
}) {
  return (
    <article className="mx-auto max-w-3xl px-4 pt-12 sm:px-6 sm:pt-16">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
      {intro ? <p className="mt-4 text-lg text-muted">{intro}</p> : null}
      <div className="mt-10 space-y-10">{children}</div>
    </article>
  );
}

function Sections({
  sections,
  vars,
}: {
  sections: Section[];
  vars: Record<string, string>;
}) {
  return (
    <>
      {sections.map((s) => (
        <section key={s.title}>
          <h2 className="text-xl font-semibold">{s.title}</h2>
          <div className="prose-block mt-3">
            {s.paragraphs.map((p, i) => (
              <p key={i}>
                <RichText text={format(p, vars)} />
              </p>
            ))}
          </div>
          {s.items ? (
            <ul className="mt-3 list-disc space-y-2 ps-6">
              {s.items.map((it, i) => (
                <li key={i}>
                  <RichText text={format(it, vars)} />
                </li>
              ))}
            </ul>
          ) : null}
          {s.after ? <p className="mt-3">{format(s.after, vars)}</p> : null}
        </section>
      ))}
    </>
  );
}

function legalVars(dict: Awaited<ReturnType<typeof getDictionary>>) {
  return {
    operator: owner.name || dict.legal.operatorFallback,
    youtube: owner.youtube,
    contact: owner.contactEmail
      ? format(dict.legal.contactEmail, { email: owner.contactEmail })
      : dict.legal.contactMissing,
  };
}

function formatDate(locale: Locale) {
  return new Intl.DateTimeFormat(localeInfo[locale].tag, {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(`${CONTENT_LAST_UPDATED}T00:00:00Z`));
}

export async function AboutPage({ locale }: { locale: Locale }) {
  const dict = await getDictionary(locale);
  const person = {
    "@type": "Person",
    name: owner.name,
    url: owner.youtube,
    sameAs: [owner.youtube],
  };
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: dict.about.heading,
    url: `${SITE_URL}${localePath(locale, "about")}`,
    inLanguage: localeInfo[locale].tag,
    mainEntity: {
      "@type": "WebSite",
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      creator: person,
    },
  };
  return (
    <PageShell title={dict.about.heading} intro={dict.about.intro}>
      <JsonLd data={structuredData} />
      <Sections sections={dict.about.sections} vars={legalVars(dict)} />
    </PageShell>
  );
}

export async function ContactPage({ locale }: { locale: Locale }) {
  const dict = await getDictionary(locale);
  return (
    <PageShell title={dict.contact.heading} intro={dict.contact.intro}>
      <section className="card p-6">
        {owner.contactEmail ? (
          <p>
            <span className="font-medium">{dict.contact.emailLabel}: </span>
            <a
              href={`mailto:${owner.contactEmail}`}
              className="text-accent underline underline-offset-2"
              dir="ltr"
            >
              {owner.contactEmail}
            </a>
          </p>
        ) : (
          <p>{dict.contact.unavailable}</p>
        )}
        <p className="mt-4 text-sm text-muted">{dict.contact.note}</p>
      </section>
    </PageShell>
  );
}

export async function LegalPage({
  locale,
  kind,
}: {
  locale: Locale;
  kind: "privacy" | "terms";
}) {
  const dict = await getDictionary(locale);
  const doc = dict[kind];
  const vars = legalVars(dict);
  return (
    <PageShell title={doc.heading}>
      <div className="-mt-6 space-y-3">
        <p className="text-sm text-muted">
          {format(dict.legal.updated, { date: formatDate(locale) })}
        </p>
        {dict.legal.translationNote && locale !== "en" ? (
          <p className="rounded-lg bg-soft px-3 py-2 text-sm text-muted">
            {dict.legal.translationNote}
          </p>
        ) : null}
        <p className="text-lg">{format(doc.intro, vars)}</p>
      </div>
      <Sections sections={doc.sections} vars={vars} />
    </PageShell>
  );
}
