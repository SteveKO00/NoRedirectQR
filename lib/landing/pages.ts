/**
 * English-only landing pages (owner's decision, 2026-12-16). The content lives here instead of messages/*.json
 * because these pages exist in English only: there are no translated versions and no hreflang alternates.
 * Keep every statement true for the product (see docs/PRODUCT_SPEC.md and the Privacy Policy).
 */

export const LANDING_LAST_UPDATED = "2026-12-16";

export interface LandingLink {
  href: string;
  label: string;
}

export interface LandingSection {
  heading: string;
  paragraphs?: string[];
  items?: string[];
  /** Render `items` as a numbered list. */
  ordered?: boolean;
  after?: string[];
  links?: LandingLink[];
}

export interface LandingFaq {
  q: string;
  a: string;
}

export interface LandingPage {
  /** URL path without the leading slash. */
  slug: string;
  kind: "landing" | "guide";
  /** Short label for breadcrumbs, the footer and related links. */
  navLabel: string;
  title: string;
  description: string;
  eyebrow: string;
  h1: string;
  lead: string;
  sections: LandingSection[];
  faq: LandingFaq[];
}

export const landingUi = {
  home: "Home",
  cta: "Create your QR code",
  faqHeading: "Frequently asked questions",
  related: "Related guides",
  footerHeading: "Guides",
  updated: "Last updated",
  caveat: "NoRedirectQR never adds a redirect of its own. The website you link to can still change, redirect or go offline.",
};

export const landingPages: LandingPage[] = [
  {
    slug: "no-expiration",
    kind: "landing",
    navLabel: "QR codes with no expiration",
    title: "Free QR Code Generator With No Expiration | NoRedirectQR",
    description:
      "Permanent QR codes with no expiration date. Your URL is stored in the code itself, so there's no redirect service or plan that can lapse. Free.",
    eyebrow: "Permanent static QR codes",
    h1: "Free QR codes that don't expire",
    lead: "A static code stores your link in its pattern. There's no service behind it that can be switched off.",
    sections: [
      {
        heading: "Why some QR codes stop working",
        paragraphs: [
          "Many free QR generators create dynamic codes. The printed pattern doesn't contain your link. It contains a short link on the provider's domain, and the provider forwards each scan to your destination.",
          "That forwarding only works while the provider keeps it running. When it stops, every printed copy breaks at the same time. Common reasons:",
        ],
        items: [
          "A free trial ends and the code is paused until you upgrade.",
          "A subscription lapses or an account is closed.",
          "A free plan reaches its scan limit.",
          "The provider changes its terms or goes out of business.",
        ],
      },
      {
        heading: "How a static code stays permanent",
        paragraphs: [
          "A code made here contains your actual content: the URL, Wi-Fi details, text, email or contact card. A phone camera reads it and opens the destination directly. There is no NoRedirectQR server in between, no account and no end date.",
          'Once you\'ve downloaded the PNG or SVG, the code works without this website. You can check it before you print: under the preview, "Exactly what this QR code contains" shows the encoded text. If it shows your own URL, there is no redirect.',
        ],
      },
      {
        heading: "What can still break a permanent code",
        paragraphs: ["The code itself doesn't expire, but what it points to can change:"],
        items: [
          "Your domain expires or changes owner.",
          "The page is moved or deleted and returns a 404 error.",
          "The website starts redirecting somewhere else.",
          "For Wi-Fi codes, the network name or password changes.",
          "The print fades, gets scratched or is covered.",
        ],
      },
      {
        heading: "How to keep a QR code working for years",
        items: [
          "Encode a URL on a domain you own, and keep the domain renewed.",
          "Point the code to a stable page, such as yourdomain.com/menu, and update that page instead of the code.",
          "If the destination has to move, add a redirect on your own website. You stay in control, without a QR service in the middle.",
          "Keep the SVG file as your master copy for future reprints.",
          "Test-scan printed copies now and then, especially outdoors.",
        ],
      },
      {
        heading: "When a dynamic code makes more sense",
        paragraphs: [
          "Dynamic codes are a fair choice if you need built-in scan statistics or have to change the destination often, and you're comfortable with an ongoing subscription. For anything printed in quantity, such as packaging, signage, business cards or menus, a static code removes that dependency.",
        ],
      },
    ],
    faq: [
      {
        q: "Do free QR codes expire?",
        a: "It depends on the type. Static QR codes don't expire, because the data is stored in the pattern itself. Many free dynamic codes stop working when a trial or plan ends, because they rely on the provider's redirect. Every code made with NoRedirectQR is static.",
      },
      {
        q: "Will my QR code stop working if NoRedirectQR shuts down?",
        a: "No. Once you've downloaded it, the code doesn't depend on this website at all. Phones read your content straight from the pattern.",
      },
      {
        q: "How long does a static QR code last?",
        a: "As long as its content is valid and the print is readable. The code has no built-in time limit. A link keeps working as long as the destination page exists.",
      },
      {
        q: "Is there a scan limit?",
        a: "No. A static code can be scanned any number of times, because no server is involved in a scan.",
      },
      {
        q: "How can I tell if a QR code is static or dynamic?",
        a: "Scan it and read the link before you open it. If it shows the destination's own domain, the code points straight to that site. If it shows a short link on a QR provider's domain, it's dynamic and depends on that provider.",
      },
    ],
  },
  {
    slug: "no-sign-up",
    kind: "landing",
    navLabel: "QR codes without sign-up",
    title: "QR Code Generator With No Sign-Up or Login | NoRedirectQR",
    description:
      "Create and download QR codes without an account or email. PNG and SVG, no watermark, no trial. Everything runs in your browser.",
    eyebrow: "No account needed",
    h1: "Create a QR code without signing up",
    lead: "No account, no email, no trial. Enter your link and download PNG or SVG.",
    sections: [
      {
        heading: "Everything works without an account",
        items: [
          "Links (with optional UTM campaign tags), Wi-Fi, plain text, email and vCard contacts.",
          "Custom colors, dot and corner styles, and a centered logo.",
          "PNG at 512, 1024 or 2048 px, vector SVG, or copy the image to your clipboard.",
          "No watermark, no trial period and no download limit.",
        ],
      },
      {
        heading: "Why we don't need your email",
        paragraphs: [
          "Most QR generators ask you to sign up because they keep your codes on their servers, usually to run dynamic redirects, show scan statistics or move you to a paid plan.",
          "NoRedirectQR creates static codes in your browser. There's nothing to store on our side, so there's nothing to log in to. Your content never leaves your device.",
        ],
      },
      {
        heading: "Make a QR code in under a minute",
        ordered: true,
        items: [
          "Choose what to encode: a link, Wi-Fi, text, email or contact card.",
          "Enter your content in the generator above.",
          "Optionally change the colors, style or add a logo.",
          'Check "Exactly what this QR code contains" under the preview.',
          "Download PNG or SVG.",
          "Test-scan it with at least two phones before you print.",
        ],
      },
      {
        heading: "Which file to download",
        paragraphs: ["Both formats are free and have no watermark. Pick the one that fits where the code will be used:"],
        items: [
          "SVG is a vector file. It stays sharp at any size, so it's the best choice for professional printing, signs and packaging. If you add a logo, it's embedded in the SVG as an image.",
          "PNG at 2048 px works well for documents, slides and most office printers.",
          "PNG at 512 or 1024 px is enough for websites, emails and messages.",
          "Copy image puts the code on your clipboard, so you can paste it straight into a document or chat, where your browser supports it.",
        ],
      },
      {
        heading: "Codes that keep working without us",
        paragraphs: [
          "Because every code here is static, there's no account that can expire and no subscription that can lapse. The downloaded file contains your content directly, so it keeps working even if you never visit this site again. If your content changes, such as a new Wi-Fi password or a new link, create a new code in a few seconds.",
        ],
      },
      {
        heading: "What you don't get without an account",
        paragraphs: [
          "There's no online dashboard, no scan statistics and no way to edit a code after printing. To measure visits, add UTM parameters and check the analytics on your own website. To find recent codes again, turn on History: it keeps up to 10 codes in this browser only.",
        ],
      },
      {
        heading: "Free for personal and commercial use",
        paragraphs: [
          "You can use the codes on flyers, menus, packaging, signs, business cards and anything else. You're responsible for the content you encode.",
        ],
        links: [{ href: "/terms", label: "Terms of Service" }],
      },
    ],
    faq: [
      {
        q: "Can I create a QR code without signing up?",
        a: "Yes. NoRedirectQR has no accounts at all. Open the page, enter your content and download the code.",
      },
      {
        q: "Is it really free, or is there a trial?",
        a: "It's free, with no trial and no paid tier. There's no watermark and no download limit. Donations are optional and unlock nothing.",
      },
      {
        q: "Do I need to give my email to download?",
        a: "No. Downloads start directly in your browser. We never ask for an email address.",
      },
      {
        q: "Can I edit the QR code later without an account?",
        a: "No. A static code can't be edited after printing. If you want to change where it leads later, encode a URL on a domain you control.",
      },
      {
        q: "Where are my QR codes saved?",
        a: "Only on your device. Downloaded files go to your downloads folder. History is off by default; if you turn it on, up to 10 codes are kept in this browser's local storage.",
      },
    ],
  },
  {
    slug: "safe-private-qr",
    kind: "landing",
    navLabel: "Private QR code generator",
    title: "Private, Client-Side QR Code Generator | NoRedirectQR",
    description:
      "QR codes generated entirely in your browser. Links, Wi-Fi passwords and logos are never uploaded, and scans never pass through our servers.",
    eyebrow: "Private by design",
    h1: "A private QR code generator that runs in your browser",
    lead: "Your content is never sent to us, and people who scan your code go straight to your link.",
    sections: [
      {
        heading: "What client-side means here",
        paragraphs: [
          "The QR code is drawn by JavaScript on your device. Links, Wi-Fi passwords, contact details and logos are used only inside your browser. The site isn't configured to send them to a server, analytics, logs or error tracking, and the generator never puts your content into a page URL.",
        ],
      },
      {
        heading: "Check it yourself",
        ordered: true,
        items: [
          "Open your browser's developer tools (F12 on most desktop browsers) and select the Network tab.",
          "Type your content, change the style and download the code.",
          "Look through the requests: none of them contains what you typed.",
        ],
      },
      {
        heading: "Private for the people who scan, too",
        paragraphs: [
          "A static code sends each phone directly to your destination. There is no tracking redirect in between, so we never learn who scanned your code, when or where.",
        ],
      },
      {
        heading: "What is stored, and where",
        items: [
          "On our servers: none of your QR content.",
          "In your browser's local storage: your theme and language choice.",
          "History is off by default. If you turn it on, up to 10 codes are saved in this browser. Wi-Fi passwords are saved only with a separate option, and unencrypted, so use it only on a private device.",
          "Our hosting provider, Vercel, processes standard request data such as your IP address and browser type to deliver the site.",
          "If advertising is enabled, Google may process data to show ads, as described in the Privacy Policy.",
        ],
        links: [{ href: "/privacy", label: "Privacy Policy" }],
      },
      {
        heading: "Keep Wi-Fi and personal codes safe",
        items: [
          "A Wi-Fi code contains the password in readable form. Post it only where you'd share the password anyway, or use a guest network.",
          "In a vCard, include only the fields you're happy to make public.",
          "Don't encode secrets such as account passwords or API keys in a text code.",
        ],
      },
      {
        heading: "A note on QR code scams",
        paragraphs: [
          "Scammers sometimes stick their own codes over real ones, a trick known as quishing. Before you open a scanned link, read the domain your phone shows, and be extra careful with pages that ask you to log in or pay. Check your own printed codes for stickers from time to time.",
          "NoRedirectQR can't check whether a destination website is safe. It only guarantees that it never adds a redirect of its own.",
        ],
      },
    ],
    faq: [
      {
        q: "Is NoRedirectQR safe to use?",
        a: "Yes. Codes are generated in your browser, so your content isn't uploaded, and there's no account to break into. NoRedirectQR doesn't add redirects or trackers to your codes. It can't vouch for the websites you link to, so only encode destinations you trust.",
      },
      {
        q: "Are my Wi-Fi passwords sent anywhere?",
        a: "No. The password goes into the code on your device and is never sent to us. Keep in mind that anyone who scans or photographs the code can read it.",
      },
      {
        q: "Does NoRedirectQR track who scans my code?",
        a: "No. Scans go straight from the phone to your content, never through our servers, so we have no scan data at all.",
      },
      {
        q: "Does NoRedirectQR use cookies or analytics?",
        a: "We don't use any analytics. Your theme, language and optional history are kept in your browser's local storage. If advertising is enabled, Google may use cookies as described in the Privacy Policy.",
      },
      {
        q: "Can a static QR code be hacked?",
        a: "The code can't be changed remotely, because there's no server behind it. The real risks are physical, such as someone sticking a different code over yours, and the destination itself, such as a website that's compromised or changes owner. Check your printed codes now and then.",
      },
    ],
  },
  {
    slug: "guide/qr-code-not-working-after-printing",
    kind: "guide",
    navLabel: "QR code not working after printing",
    title: "QR Code Not Working After Printing? How to Fix It",
    description:
      "Printed QR code stopped working? Learn the common causes, from expired dynamic codes to broken links and low contrast, and how to fix each one.",
    eyebrow: "Troubleshooting guide",
    h1: "QR code not working after printing? Here's how to fix it",
    lead: "Most printed codes fail for one of four reasons: an expired redirect service, a broken destination, poor contrast or the wrong size.",
    sections: [
      {
        heading: "Step 1: Find out what's actually failing",
        paragraphs: [
          "Scan the printed code with at least two phones, for example the camera app and Google Lens. What happens tells you where to look:",
        ],
        items: [
          "Nothing happens: the phone can't read the code. It's a print or design problem (cause 3 or 4).",
          'A short link opens and shows an error, an "expired" notice or an upgrade page: the dynamic code\'s redirect has stopped (cause 1).',
          "The right website opens, but with a 404 error or the wrong page: the destination changed (cause 2).",
          "It works on one phone but not another: the code is barely readable (cause 3 or 4).",
        ],
      },
      {
        heading: "Cause 1: The QR provider's redirect expired",
        paragraphs: [
          "A dynamic code sends every scan through the provider's short link. When a trial ends or a subscription lapses, the provider may switch that link off or show its own page instead.",
        ],
        items: [
          "Fastest fix: renew with the provider, or contact them to restore the code.",
          "Permanent fix: create a static code with your real URL and replace the printed copies. A sticker over the old code works for most signs and menus.",
          "Next time: use a static code, ideally pointing to a URL on your own domain.",
        ],
      },
      {
        heading: "Cause 2: The destination changed or broke",
        items: [
          "The page was moved or deleted: restore it, or add a redirect on your website from the old address to the new one.",
          "The domain expired: renew it as soon as possible, before someone else registers it.",
          "There's a typo in the encoded URL: you'll need a new code. Before printing, always check \"Exactly what this QR code contains\" under the preview.",
          "The site moved from http:// to https:// or to a new domain: set up a redirect on the old address.",
          "The Wi-Fi name or password changed: create a new Wi-Fi code.",
        ],
        after: [
          "If the code points to your own domain, you can usually fix it without reprinting by changing what that address serves.",
        ],
      },
      {
        heading: "Cause 3: The print is hard to read",
        items: [
          "Low contrast, light colors or inverted colors: print dark modules on a light background.",
          "No quiet zone: keep a white margin around the code, at least four modules wide, and don't crop it or place it on a busy photo.",
          "Glare or curved surfaces: use a matte finish and a flat spot, away from folds and bottle curves.",
          "A large logo or decorative dots: make the logo smaller, use square modules and error correction level H.",
          "Blurry or pixelated print: export SVG or a 2048 px PNG instead of enlarging a small image.",
        ],
      },
      {
        heading: "Cause 4: The code is too small or too dense",
        paragraphs: [
          "As a rule of thumb, make the code at least 0.8 in (2 cm) wide and about one-tenth of the scanning distance. A poster read from 10 ft (3 m) away needs a code about 12 in (30 cm) wide.",
          "Long content makes a denser code that needs a bigger print. Remove parameters you don't need, or use a shorter page address on your own domain. If there's no logo, a lower error correction level also makes the code simpler.",
        ],
      },
      {
        heading: "Fixing codes that are already printed",
        items: [
          "Print stickers with a new static code and place them over the old ones.",
          "If the code points to your own domain, fix or redirect that address on your website.",
          "Replace the most visible copies first, such as entrance signs, packaging and table menus.",
          "Keep one test copy and scan it again after every change.",
        ],
      },
      {
        heading: "Checklist before your next print run",
        ordered: true,
        items: [
          "Check the exact encoded content under the preview.",
          "Test-scan with at least two different phones.",
          "Use dark on light and keep the white border.",
          "Export SVG or a 2048 px PNG.",
          "Size the code for the scanning distance.",
          "Print a proof on the real material and scan it in realistic lighting.",
        ],
      },
    ],
    faq: [
      {
        q: "Why did my QR code stop working?",
        a: "Usually because it was a dynamic code whose redirect expired, or because the page it points to changed. Print problems such as low contrast, small size or glare are the next most common cause. Scan it and see what opens to find out which.",
      },
      {
        q: "Can an expired QR code be fixed without reprinting?",
        a: "Only if the redirect can be restored. For a dynamic code, that means renewing with the provider. If the code points to your own domain, you can add a redirect on your site. Otherwise you need a new code, which you can print as a sticker over the old one.",
      },
      {
        q: "Do static QR codes expire?",
        a: "No. A static code stores its content in the pattern itself, so there's no service that can expire. It only stops working if the destination changes or the print becomes unreadable.",
      },
      {
        q: "Why does my QR code scan on one phone but not another?",
        a: "The code is at the edge of readability. Increase the contrast and size, keep the white border, make any logo smaller and test again with several phones.",
      },
      {
        q: "What is the minimum size for a printed QR code?",
        a: "About 0.8 in (2 cm) wide for close-up scanning, and roughly one-tenth of the scanning distance in general. Longer content needs a larger print.",
      },
    ],
  },
];

export function landingPage(slug: string): LandingPage {
  const page = landingPages.find((p) => p.slug === slug);
  if (!page) throw new Error(`Unknown landing page: ${slug}`);
  return page;
}
