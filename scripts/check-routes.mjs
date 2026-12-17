// Checks a running build: status codes, redirects, canonical/hreflang, raw-HTML content,
// JSON-LD, sitemap, robots, llms.txt and ads.txt.
// Usage: BASE_URL=http://localhost:3000 node scripts/check-routes.mjs
import { readFileSync } from "node:fs";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://noredirectqr.com";
const locales = [
  "en",
  "vi",
  "zh-hans",
  "zh-hant",
  "ja",
  "ko",
  "es",
  "pt",
  "fr",
  "de",
  "ru",
  "ar",
  "hi",
  "id",
  "th",
];
const pages = ["", "about", "contact", "privacy", "terms"];
// English-only landing pages (lib/landing/pages.ts): title, description, H1 and FAQ count are checked against it.
const landing = [
  {
    slug: "no-expiration",
    title: "Free QR Code Generator With No Expiration | NoRedirectQR",
    h1: "Free QR codes that don't expire",
  },
  {
    slug: "no-sign-up",
    title: "QR Code Generator With No Sign-Up or Login | NoRedirectQR",
    h1: "Create a QR code without signing up",
  },
  {
    slug: "safe-private-qr",
    title: "Private, Client-Side QR Code Generator | NoRedirectQR",
    h1: "A private QR code generator that runs in your browser",
  },
  {
    slug: "guide/qr-code-not-working-after-printing",
    title: "QR Code Not Working After Printing? How to Fix It",
    h1: "QR code not working after printing? Here's how to fix it",
  },
];
const path = (l, p) =>
  l === "en" ? (p ? `/${p}` : "/") : p ? `/${l}/${p}` : `/${l}`;

let failures = 0;
const internal = new Set();
const fail = (msg) => {
  failures++;
  console.log("FAIL", msg);
};

const decode = (s) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");

for (const l of locales) {
  const dict = JSON.parse(
    readFileSync(new URL(`../messages/${l}.json`, import.meta.url), "utf8"),
  );
  for (const p of pages) {
    const url = path(l, p);
    const res = await fetch(BASE + url, { redirect: "manual" });
    if (res.status !== 200) {
      fail(`${url} status ${res.status}`);
      continue;
    }
    const html = await res.text();
    const text = decode(html);
    const lang = /<html[^>]*\blang="([^"]+)"/.exec(html)?.[1];
    const dir = /<html[^>]*\bdir="([^"]+)"/.exec(html)?.[1];
    if (!lang) fail(`${url} missing html lang`);
    if (l === "ar" && dir !== "rtl") fail(`${url} dir=${dir}`);
    if (l !== "ar" && dir !== "ltr") fail(`${url} dir=${dir}`);
    const canonical = /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1];
    const expected = SITE + (url === "/" ? "" : url);
    if (canonical !== expected && canonical !== expected + "/")
      fail(`${url} canonical ${canonical} != ${expected}`);
    const hreflangs = [
      ...html.matchAll(
        /<link rel="alternate" hrefLang="([^"]+)" href="([^"]+)"/gi,
      ),
    ];
    if (hreflangs.length !== 16)
      fail(`${url} hreflang count ${hreflangs.length}`);
    if (!hreflangs.some((m) => m[1] === "x-default"))
      fail(`${url} missing x-default`);
    const titleTag = /<title>([^<]*)<\/title>/.exec(html)?.[1];
    if (!titleTag) fail(`${url} missing title`);
    if (!/<meta name="description" content="[^"]{20,}"/.test(html))
      fail(`${url} missing description`);
    if (!/<meta property="og:image" content="[^"]+og\.png"/.test(html))
      fail(`${url} missing og:image`);
    const h1s = [...html.matchAll(/<h1[\s>]/g)].length;
    if (h1s !== 1) fail(`${url} has ${h1s} h1`);
    if (p === "") {
      if (!text.includes(dict.hero.title))
        fail(`${url} hero title not in HTML`);
      for (const item of dict.content.faq.items)
        if (!text.includes(item.q)) fail(`${url} FAQ q missing: ${item.q}`);
      if (!text.includes(dict.content.comparison.heading))
        fail(`${url} comparison missing`);
      if (
        !html.includes('id="guides"') ||
        !text.includes(dict.content.guides.heading)
      )
        fail(`${url} Guides section missing`);
      if (!html.includes(`href="${l === "en" ? "" : `/${l}`}/#guides"`))
        fail(`${url} header Guides link missing`);
      // Collapsed content must still be in the initial HTML, and every <details> must start closed.
      for (const pt of dict.hero.points)
        if (!text.includes(pt)) fail(`${url} hero point missing: ${pt}`);
      for (const row of dict.content.comparison.rows)
        if (!text.includes(row[1])) fail(`${url} comparison row missing`);
      for (const st of dict.content.testing.steps)
        if (!text.includes(st.text)) fail(`${url} printing guide step missing`);
      if (/<details[^>]*\sopen[\s>=]/.test(html))
        fail(`${url} has a <details> open by default`);
      const detailsCount = [...html.matchAll(/<details[\s>]/g)].length;
      // hero + comparison + printing guide + UTM + FAQ block + one per FAQ item (the generator has a few of its own)
      const minDetails = 5 + dict.content.faq.items.length;
      if (detailsCount < minDetails)
        fail(
          `${url} expected at least ${minDetails} <details>, got ${detailsCount}`,
        );
      for (const pgh of dict.content.utm.paragraphs)
        if (!text.replace(/<wbr\/?>/g, "").includes(pgh))
          fail(`${url} UTM paragraph missing`);
      if ((html.match(/<table/g) || []).length !== 1)
        fail(`${url} expected exactly one comparison table`);
      // PayPal.Me link is on by default (owner's handle in lib/site.ts); "off" hides it.
      const checkout = process.env.NEXT_PUBLIC_DONATIONS_CHECKOUT === "true";
      const donateOn =
        checkout || process.env.NEXT_PUBLIC_PAYPAL_ME_HANDLE !== "off";
      if (text.includes(dict.donate.heading) !== donateOn)
        fail(`${url} donation section visibility != ${donateOn}`);
      const handle = (
        process.env.NEXT_PUBLIC_PAYPAL_ME_HANDLE || "mrkopaypal"
      ).replace(/^@/, "");
      if (
        donateOn &&
        !checkout &&
        !html.includes(`href="https://www.paypal.com/paypalme/${handle}"`)
      )
        fail(`${url} PayPal.Me link missing`);
      const ld = [
        ...html.matchAll(
          /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
        ),
      ];
      if (ld.length === 0) fail(`${url} no JSON-LD`);
      for (const m of ld) {
        try {
          const data = JSON.parse(m[1]);
          const graph = Array.isArray(data) ? data : data["@graph"] || [data];
          const faq = graph.find((g) => g["@type"] === "FAQPage");
          if (!faq || faq.mainEntity.length !== dict.content.faq.items.length)
            fail(`${url} FAQPage mismatch`);
          for (const q of faq?.mainEntity ?? [])
            if (!text.includes(q.name))
              fail(`${url} JSON-LD question not visible: ${q.name}`);
          if (JSON.stringify(data).match(/aggregateRating|review/i))
            fail(`${url} JSON-LD contains ratings/reviews`);
        } catch (e) {
          fail(`${url} JSON-LD parse error ${e.message}`);
        }
      }
    } else if (p === "privacy" || p === "terms") {
      if (!text.includes(dict[p].heading)) fail(`${url} heading missing`);
      if (!text.includes("Mr.KO")) fail(`${url} operator name missing`);
    } else if (p === "about") {
      if (!text.includes(dict.about.sections[0].title))
        fail(`${url} "who made it" section missing`);
      if (!text.includes("Mr.KO")) fail(`${url} operator name missing`);
      if (!html.includes('href="https://www.youtube.com/mrkoyt"'))
        fail(`${url} YouTube link missing`);
      if (
        !/"@type":"AboutPage"/.test(html) ||
        !/"@type":"Person","name":"Mr.KO"/.test(html)
      )
        fail(`${url} AboutPage/Person JSON-LD missing`);
    }
    // Internal links must resolve (checked once below)
    for (const m of html.matchAll(/href="(\/[^"#?]*)"/g)) internal.add(m[1]);
  }
}

for (const lp of landing) {
  const url = `/${lp.slug}`;
  const res = await fetch(BASE + url, { redirect: "manual" });
  if (res.status !== 200) {
    fail(`${url} status ${res.status}`);
    continue;
  }
  const html = await res.text();
  const text = decode(html);
  if (/<html[^>]*\blang="([^"]+)"/.exec(html)?.[1] !== "en")
    fail(`${url} html lang is not en`);
  const canonical = /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1];
  if (canonical !== SITE + url) fail(`${url} canonical ${canonical}`);
  // No translations exist, so no hreflang alternates may point to missing pages.
  const hreflangs = [...html.matchAll(/<link rel="alternate" hrefLang=/gi)]
    .length;
  if (hreflangs !== 0) fail(`${url} has ${hreflangs} hreflang links`);
  const title = decode(/<title>([^<]*)<\/title>/.exec(html)?.[1] ?? "");
  if (title !== lp.title) fail(`${url} title "${title}"`);
  if (title.length > 60) fail(`${url} title longer than 60 characters`);
  const desc = decode(
    /<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? "",
  );
  if (desc.length < 50 || desc.length > 155)
    fail(`${url} description length ${desc.length}`);
  const h1s = [...html.matchAll(/<h1[^>]*>([^<]*)<\/h1>/g)];
  if (h1s.length !== 1 || decode(h1s[0][1]) !== lp.h1)
    fail(`${url} h1 ${JSON.stringify(h1s.map((m) => m[1]))}`);
  if (!html.includes('id="generator"')) fail(`${url} generator missing`);
  if (!html.includes('data-testid="landing-content"'))
    fail(`${url} article content missing`);
  if (/<details[^>]*\sopen[\s>=]/.test(html))
    fail(`${url} has a <details> open by default`);
  const ld = [
    ...html.matchAll(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
    ),
  ];
  try {
    const graph = ld.flatMap((m) => [JSON.parse(m[1])].flat());
    const faq = graph.find((g) => g["@type"] === "FAQPage");
    if (!faq || faq.mainEntity.length < 4)
      fail(`${url} FAQPage missing or too short`);
    for (const q of faq?.mainEntity ?? [])
      if (!text.includes(q.name))
        fail(`${url} JSON-LD question not visible: ${q.name}`);
    if (!graph.some((g) => g["@type"] === "BreadcrumbList"))
      fail(`${url} BreadcrumbList missing`);
    if (JSON.stringify(graph).match(/aggregateRating|review/i))
      fail(`${url} JSON-LD contains ratings/reviews`);
  } catch (e) {
    fail(`${url} JSON-LD parse error ${e.message}`);
  }
  for (const other of landing)
    if (other !== lp && !html.includes(`href="/${other.slug}"`))
      fail(`${url} no link to /${other.slug}`);
  for (const m of html.matchAll(/href="(\/[^"#?]*)"/g)) internal.add(m[1]);
}
// The English footer lists the guides; other locales don't (the guides are English only).
{
  const en = await (await fetch(BASE + "/")).text();
  for (const lp of landing)
    if (!en.includes(`href="/${lp.slug}"`))
      fail(`/ footer has no link to /${lp.slug}`);
  // The home page's Guides section links to them in every locale; outside English the links are marked as English.
  const vi = await (await fetch(BASE + "/vi")).text();
  for (const lp of landing)
    if (
      ![...vi.matchAll(/<a [^>]*>/g)].some(
        (m) =>
          m[0].includes(`href="/${lp.slug}"`) && m[0].includes('hrefLang="en"'),
      )
    )
      fail(`/vi Guides link to /${lp.slug} missing or not marked hreflang=en`);
  const viFooter = vi.slice(vi.lastIndexOf("<footer"));
  if (landing.some((lp) => viFooter.includes(`href="/${lp.slug}"`)))
    fail("/vi footer links to English-only guides");
}

for (const href of internal) {
  const res = await fetch(BASE + href, { redirect: "manual" });
  if (res.status !== 200) fail(`internal link ${href} -> ${res.status}`);
}
console.log(`checked ${internal.size} internal links`);

const expectStatus = async (url, status, location) => {
  const res = await fetch(BASE + url, { redirect: "manual" });
  if (res.status !== status)
    return fail(`${url} expected ${status}, got ${res.status}`);
  if (location) {
    const loc = res.headers.get("location") || "";
    if (!loc.endsWith(location)) fail(`${url} location ${loc} != ${location}`);
  }
};
await expectStatus("/en", 308, "/");
await expectStatus("/en/privacy", 308, "/privacy");
await expectStatus("/it", 404);
await expectStatus("/xx/about", 404);
await expectStatus("/vi/does-not-exist", 404);
// Without full server configuration the donation API must stay disabled.
if (process.env.DONATIONS_ENABLED !== "true") {
  for (const [url, method] of [
    ["/api/donations/orders", "POST"],
    ["/api/donations/orders/ABCDEFGHIJ12345/capture", "POST"],
    ["/api/donations/orders/ABCDEFGHIJ12345", "GET"],
    ["/api/paypal/webhook", "POST"],
  ]) {
    const res = await fetch(BASE + url, {
      method,
      body: method === "POST" ? "{}" : undefined,
      headers: { "content-type": "application/json" },
    });
    if (res.status !== 503)
      fail(`${method} ${url} expected 503 while disabled, got ${res.status}`);
  }
}
const securityTxt = await fetch(BASE + "/.well-known/security.txt");
const securityBody = await securityTxt.text();
if (securityTxt.status !== 200)
  fail(`security.txt status ${securityTxt.status}`);
if (!/^Contact: mailto:\S+@\S+$/m.test(securityBody))
  fail("security.txt missing Contact");
const expiresMatch = securityBody.match(/^Expires: (\S+)$/m);
const expiresAt = expiresMatch ? Date.parse(expiresMatch[1]) : NaN;
if (!(expiresAt > Date.now() && expiresAt < Date.now() + 366 * 86_400_000))
  fail("security.txt Expires missing or not within a year");
if (!securityBody.includes(`Canonical: ${SITE}/.well-known/security.txt`))
  fail("security.txt Canonical");
const hsts =
  (await fetch(BASE + "/")).headers.get("strict-transport-security") || "";
if (
  !/max-age=\d{8,}/.test(hsts) ||
  !hsts.includes("includeSubDomains") ||
  hsts.includes("preload")
)
  fail(`HSTS header "${hsts}"`);
await expectStatus(
  "/ads.txt",
  process.env.NEXT_PUBLIC_ADSENSE_CLIENT ? 200 : 404,
);

const sitemap = await (await fetch(BASE + "/sitemap.xml")).text();
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (locs.length !== locales.length * pages.length + landing.length)
  fail(`sitemap has ${locs.length} URLs`);
for (const lp of landing)
  if (!locs.includes(`${SITE}/${lp.slug}`)) fail(`sitemap missing /${lp.slug}`);
const llmsText = await (await fetch(BASE + "/llms.txt")).text();
for (const lp of landing)
  if (!llmsText.includes(`/${lp.slug}`)) fail(`llms.txt missing /${lp.slug}`);
for (const loc of locs) {
  const res = await fetch(BASE + loc.replace(SITE, "") || "/", {
    redirect: "manual",
  });
  if (res.status !== 200) fail(`sitemap URL ${loc} -> ${res.status}`);
}
const robots = await (await fetch(BASE + "/robots.txt")).text();
if (/Disallow:\s*\/\s*$/m.test(robots)) fail("robots.txt disallows everything");
if (!robots.includes("Sitemap:")) fail("robots.txt missing sitemap");
const llms = await fetch(BASE + "/llms.txt");
if (llms.status !== 200 || !(await llms.text()).includes("NoRedirectQR"))
  fail("llms.txt");
const og = await fetch(BASE + "/og.png");
if (og.status !== 200 || og.headers.get("content-type") !== "image/png")
  fail("og.png");

console.log(
  failures
    ? `${failures} failure(s)`
    : `All route checks passed (${locales.length * pages.length + landing.length} pages, ${locs.length} sitemap URLs)`,
);
process.exit(failures ? 1 : 0);
