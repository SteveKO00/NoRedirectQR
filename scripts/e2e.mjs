/**
 * End-to-end checks against a running build (default http://localhost:3000):
 *   npm run build && npm start   # in one terminal
 *   npm run test:e2e             # in another
 *
 * Drives the real UI in Chromium, downloads PNG/SVG exports and decodes them with jsQR,
 * an independent decoder, to confirm the exact encoded content.
 * Requires the `playwright` package with Chromium (set PLAYWRIGHT_MODULE to its path if it
 * is installed globally).
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import jsQR from "jsqr";

const require = createRequire(import.meta.url);
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const BASE = process.env.BASE_URL || "http://localhost:3000";
const OUT = path.join(root, "test-results");
fs.mkdirSync(OUT, { recursive: true });

async function loadPlaywright() {
  const candidates = [process.env.PLAYWRIGHT_MODULE, "playwright", "/opt/node22/lib/node_modules/playwright/index.mjs"].filter(Boolean);
  for (const c of candidates) {
    try {
      return await import(c);
    } catch {
      /* try next */
    }
  }
  throw new Error("Playwright not found. Install it or set PLAYWRIGHT_MODULE.");
}

let failures = 0;
const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok, detail });
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`);
}

const utf8 = (s) => Array.from(Buffer.from(s, "utf8"));
const sameBytes = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

function decodePng(file) {
  const png = PNG.sync.read(fs.readFileSync(file));
  const res = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  return { res, width: png.width, height: png.height };
}

async function download(page, buttonName) {
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: buttonName, exact: true }).click()]);
  const file = path.join(OUT, dl.suggestedFilename());
  await dl.saveAs(file);
  return file;
}

async function decodeSvgInPage(page, file) {
  const svg = fs.readFileSync(file, "utf8");
  return page.evaluate(async (svgText) => {
    const blob = new Blob([svgText], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = c.height = 900;
    const ctx = c.getContext("2d");
    ctx.drawImage(img, 0, 0, 900, 900);
    const d = ctx.getImageData(0, 0, 900, 900);
    // eslint-disable-next-line no-undef
    const r = window.jsQR(d.data, 900, 900);
    return r ? Array.from(r.binaryData) : null;
  }, svg);
}

async function waitPreview(page) {
  await page.getByTestId("qr-preview").waitFor({ state: "visible", timeout: 10000 });
  await page.waitForTimeout(400);
}

async function selectType(page, name) {
  await page.getByRole("tab", { name, exact: true }).click();
}

function makeLogo(file) {
  const png = new PNG({ width: 200, height: 200 });
  for (let y = 0; y < 200; y++)
    for (let x = 0; x < 200; x++) {
      const i = (y * 200 + x) * 4;
      const inCircle = (x - 100) ** 2 + (y - 100) ** 2 < 90 ** 2;
      png.data[i] = inCircle ? 234 : 255;
      png.data[i + 1] = inCircle ? 88 : 255;
      png.data[i + 2] = inCircle ? 12 : 255;
      png.data[i + 3] = 255;
    }
  fs.writeFileSync(file, PNG.sync.write(png));
}

const { chromium } = await loadPlaywright();
const browser = await chromium.launch();
const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 900 } });
await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
const page = await context.newPage();
const consoleErrors = [];
page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
page.on("pageerror", (e) => consoleErrors.push(e.message));
page.on("request", (r) => {
  // The QR content must never leave the browser: no request URL may contain our test markers.
  if (/ünï|Café|tờ|Nguyễn|SECRET-PASS/.test(decodeURIComponent(r.url()))) consoleErrors.push(`Content leaked in request: ${r.url()}`);
});
await page.goto(BASE + "/", { waitUntil: "networkidle" });
await page.addScriptTag({ path: require.resolve("jsqr/dist/jsQR.js") });

// ---------- 1. URL with Unicode, existing query, fragment and UTM ----------
{
  await page.getByLabel("Website URL", { exact: true }).fill("example.com/ünï/路径?utm_source=old&x=1#top");
  await page.getByText("Add UTM campaign parameters").click();
  await page.getByLabel("utm_source").fill("flyer");
  await page.getByLabel("utm_medium").fill("qr");
  await page.getByLabel("utm_campaign").fill("tờ rơi 2026");
  await waitPreview(page);
  const expectedKeep = "https://example.com/ünï/路径?utm_source=old&x=1&utm_medium=qr&utm_campaign=t%E1%BB%9D%20r%C6%A1i%202026#top";
  for (const size of [512, 1024, 2048]) {
    await page.getByText(`${size} px`, { exact: true }).click();
    const file = await download(page, "Download PNG");
    const { res, width } = decodePng(file);
    check(`URL+UTM (keep) PNG ${size}px decodes exactly`, !!res && sameBytes(res.binaryData, utf8(expectedKeep)) && width === size, res ? res.data : "no QR found");
  }
  const notice = await page.getByText("utm_source already exists in your URL").count();
  check("Existing UTM notice shown (keep mode)", notice > 0);

  await page.getByText("Replace it with mine", { exact: true }).click();
  await waitPreview(page);
  const expectedReplace = "https://example.com/ünï/路径?utm_source=flyer&x=1&utm_medium=qr&utm_campaign=t%E1%BB%9D%20r%C6%A1i%202026#top";
  const file = await download(page, "Download SVG");
  const bytes = await decodeSvgInPage(page, file);
  check("URL+UTM (replace) SVG decodes exactly", !!bytes && sameBytes(bytes, utf8(expectedReplace)));
  const shown = await page.getByTestId("qr-payload").textContent().catch(() => null);
  check("Payload preview shows the exact encoded URL", shown === expectedReplace || shown === null, shown ?? "(collapsed)");
}

// ---------- 2. Wi-Fi with special characters ----------
{
  await selectType(page, "Wi-Fi");
  await page.getByLabel("Network name (SSID)", { exact: true }).fill('Café;Net,"5G":\\');
  await page.getByLabel("Password", { exact: true }).fill('SECRET-PASS;a,b:c"d\\e');
  await page.getByLabel("Hidden network").check();
  await waitPreview(page);
  const expected = 'WIFI:T:WPA;S:Café\\;Net\\,\\"5G\\"\\:\\\\;P:SECRET-PASS\\;a\\,b\\:c\\"d\\\\e;H:true;;';
  const file = await download(page, "Download PNG");
  const { res } = decodePng(file);
  check("Wi-Fi with special characters decodes exactly", !!res && sameBytes(res.binaryData, utf8(expected)), res ? res.data : "no QR found");
}

// ---------- 3. Logo: ECL H forced, PNG and SVG decode ----------
{
  await selectType(page, "URL / Link");
  await page.getByLabel("Website URL", { exact: true }).fill("https://example.org/landing?id=42");
  await page.getByText("Add UTM campaign parameters").click(); // close UTM (disables UTM)
  const logo = path.join(OUT, "logo-test.png");
  makeLogo(logo);
  await page.locator('input[type="file"]').setInputFiles(logo);
  await page.getByRole("button", { name: "Remove logo" }).waitFor();
  await waitPreview(page);
  const ecl = await page.getByLabel("Error correction", { exact: true }).inputValue();
  const disabled = await page.getByLabel("Error correction", { exact: true }).isDisabled();
  check("Logo forces error correction H (locked)", ecl === "H" && disabled, `${ecl}, disabled=${disabled}`);
  for (const size of ["Small", "Medium", "Large"]) {
    await page.getByText(size, { exact: true }).click();
    await waitPreview(page);
    await page.getByText("1024 px", { exact: true }).click();
    const file = await download(page, "Download PNG");
    const { res } = decodePng(file);
    check(`Logo (${size}) PNG 1024px decodes`, !!res && res.data === "https://example.org/landing?id=42", res ? res.data : "no QR found");
  }
  const svgFile = await download(page, "Download SVG");
  const svgText = fs.readFileSync(svgFile, "utf8");
  check("SVG with logo embeds the image as a data URI (no external reference)", /<image[^>]+href="data:image\/png;base64,/.test(svgText));
  const bytes = await decodeSvgInPage(page, svgFile);
  check("SVG with logo decodes", !!bytes && sameBytes(bytes, utf8("https://example.org/landing?id=42")));
  await page.getByRole("button", { name: "Remove logo" }).click();
}

// ---------- 4. Text, email, vCard with Unicode ----------
{
  await selectType(page, "Text");
  const text = "Xin chào 👋 — こんにちは — مرحبا";
  await page.getByRole("textbox", { name: "Text", exact: true }).fill(text);
  await waitPreview(page);
  let file = await download(page, "Download PNG");
  let { res } = decodePng(file);
  check("Unicode text (incl. emoji) decodes exactly", !!res && sameBytes(res.binaryData, utf8(text)), res?.data);

  await selectType(page, "Email");
  await page.getByLabel("Recipient email", { exact: true }).fill("hello@example.com");
  await page.getByLabel("Subject (optional)").fill("Hi & welcome");
  await waitPreview(page);
  file = await download(page, "Download PNG");
  ({ res } = decodePng(file));
  check("Email mailto decodes exactly", res?.data === "mailto:hello@example.com?subject=Hi%20%26%20welcome", res?.data);

  await selectType(page, "vCard");
  await page.getByLabel("First name").fill("Nguyễn");
  await page.getByLabel("Last name").fill("An");
  await page.getByLabel("Phone").fill("+84 90 000 0000");
  await waitPreview(page);
  file = await download(page, "Download PNG");
  ({ res } = decodePng(file));
  const vcard = ["BEGIN:VCARD", "VERSION:3.0", "N:An;Nguyễn;;;", "FN:Nguyễn An", "TEL;TYPE=CELL:+84 90 000 0000", "END:VCARD"].join("\r\n");
  check("vCard decodes exactly", !!res && sameBytes(res.binaryData, utf8(vcard)), res?.data);
}

// ---------- 5. Low contrast warning, copy to clipboard ----------
{
  await page.locator('input[type="color"]').first().fill("#dddddd");
  await page.waitForTimeout(300);
  check("Low-contrast warning shown", (await page.getByText(/Contrast is very low/).count()) > 0);
  await page.getByRole("button", { name: "Reset style" }).click();

  await page.getByRole("button", { name: "Copy image", exact: true }).click();
  await page.waitForTimeout(1500);
  const status = await page.getByRole("status").filter({ hasText: /clipboard|Copy/ }).first().textContent().catch(() => "");
  const clip = await page
    .evaluate(async () => {
      const items = await navigator.clipboard.read();
      return items[0]?.types ?? [];
    })
    .catch((e) => [`error: ${e.message}`]);
  check("Copy image puts a PNG on the clipboard", clip.includes("image/png"), `${status} | ${clip.join(",")}`);
}

// ---------- 6. History: off by default, opt-in, no Wi-Fi password unless opted in ----------
{
  const before = await page.evaluate(() => localStorage.getItem("nrq-history-v1"));
  check("History is off by default (nothing stored after downloads)", before === null);
  await page.getByText("Save my last 10 QR codes in this browser").click();
  await selectType(page, "Wi-Fi");
  await waitPreview(page);
  await download(page, "Download PNG");
  await page.waitForTimeout(300);
  let stored = await page.evaluate(() => localStorage.getItem("nrq-history-v1") || "");
  check("History saves the Wi-Fi item without its password", stored.includes("Café") && !stored.includes("SECRET-PASS"));
  await page.getByText("Also save Wi-Fi passwords").click();
  await download(page, "Download PNG");
  await page.waitForTimeout(300);
  stored = await page.evaluate(() => localStorage.getItem("nrq-history-v1") || "");
  check("Password saved only after the separate opt-in", stored.includes("SECRET-PASS"));
  await page.getByText("Also save Wi-Fi passwords").click();
  stored = await page.evaluate(() => localStorage.getItem("nrq-history-v1") || "");
  check("Turning the opt-in off removes stored passwords", !stored.includes("SECRET-PASS"));
  const items = await page.getByRole("list", { name: "Saved QR codes" }).getByRole("listitem").count();
  check("History list renders items", items >= 1, `${items} item(s)`);
  await page.getByText("Save my last 10 QR codes in this browser").click();
  stored = await page.evaluate(() => localStorage.getItem("nrq-history-v1"));
  check("Turning history off deletes stored items", stored === null);
}

// ---------- 7. Quick "Download PNG" below the input: uses the current QR and selected size ----------
{
  await selectType(page, "Text");
  const box = page.getByRole("textbox", { name: "Text", exact: true });
  await page.getByText("1024 px", { exact: true }).click();
  await box.fill("quick-one");
  await waitPreview(page);
  const quick = page.getByTestId("quick-png");
  check("Quick PNG button is labelled with the selected size", (await quick.textContent())?.includes("1024") ?? false, await quick.textContent());
  let [dl] = await Promise.all([page.waitForEvent("download"), quick.click()]);
  let file = path.join(OUT, `quick-1-${dl.suggestedFilename()}`);
  await dl.saveAs(file);
  let { res, width } = decodePng(file);
  check("Quick PNG decodes the current content at the selected size", res?.data === "quick-one" && width === 1024, `${res?.data} ${width}`);

  // Change the content and click immediately: the button must wait for the new render, never export the old one.
  await box.fill("quick-two");
  const disabledRightAway = await quick.isDisabled();
  [dl] = await Promise.all([page.waitForEvent("download"), quick.click()]);
  file = path.join(OUT, `quick-2-${dl.suggestedFilename()}`);
  await dl.saveAs(file);
  ({ res } = decodePng(file));
  check("Quick PNG never exports a stale QR after an edit", res?.data === "quick-two", `${res?.data} (disabled right after edit: ${disabledRightAway})`);

  await box.fill("");
  await page.waitForTimeout(300);
  check("Quick PNG button is hidden when there is no valid content", (await quick.count()) === 0);
  await box.fill("quick-three");
  await waitPreview(page);
}

// ---------- 8. Collapsible hero points and content sections ----------
{
  const p2 = await context.newPage();
  await p2.goto(BASE + "/", { waitUntil: "networkidle" });
  const heroSummary = p2.locator("details summary").filter({ hasText: "Your link is encoded directly into the code" });
  const heroPoint = p2.getByText("No expiration. We don't set an end date", { exact: false });
  const compareSummary = p2.locator("summary").filter({ has: p2.locator("#compare-heading") });
  const guideSummary = p2.locator("summary").filter({ has: p2.locator("#testing-heading") });
  const utmSummary = p2.locator("summary").filter({ has: p2.locator("#utm-heading") });
  const faqSummary = p2.locator("summary").filter({ has: p2.locator("#faq-heading") });
  const firstQ = p2.locator("#faq details details").first();
  const isOpen = (loc) => loc.evaluate((el) => el.parentElement.open);
  check(
    "Hero points, comparison and printing guide are closed by default",
    !(await heroPoint.isVisible()) && !(await isOpen(compareSummary)) && !(await isOpen(guideSummary)),
  );
  await heroSummary.click();
  check("Hero tagline toggles the points (mouse)", await heroPoint.isVisible());
  await compareSummary.focus();
  await p2.keyboard.press("Enter");
  check("Comparison opens with the keyboard, independently of the printing guide", (await isOpen(compareSummary)) && !(await isOpen(guideSummary)));
  await guideSummary.focus();
  await p2.keyboard.press("Space");
  check("Printing guide opens with Space, comparison stays open", (await isOpen(guideSummary)) && (await isOpen(compareSummary)));
  await heroSummary.focus();
  await p2.keyboard.press("Enter");
  check("Hero points collapse again", !(await heroPoint.isVisible()));
  check("UTM section and FAQ block are closed by default", !(await isOpen(utmSummary)) && !(await isOpen(faqSummary)));
  await faqSummary.click();
  check("FAQ block opens to show its questions, each still closed", (await isOpen(faqSummary)) && (await firstQ.isVisible()) && !(await firstQ.evaluate((d) => d.open)));
  await firstQ.locator(":scope > summary").click();
  check("A FAQ question opens independently", await firstQ.evaluate((d) => d.open));
  await utmSummary.click();
  check("UTM section opens", await isOpen(utmSummary));
  await p2.close();
}

// ---------- 9. Layout: no horizontal overflow; table on desktop, cards on mobile ----------
for (const [w, h] of [[320, 720], [375, 812], [390, 844], [430, 932], [1280, 900]]) {
  for (const loc of ["/", "/vi", "/ar", "/de"]) {
    const p3 = await browser.newPage({ viewport: { width: w, height: h } });
    await p3.goto(BASE + loc, { waitUntil: "networkidle" });
    // Open every <details> so their content counts towards overflow.
    await p3.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
    await p3.waitForTimeout(150);
    const m = await p3.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      cw: document.documentElement.clientWidth,
      table: !!document.querySelector("#compare-heading")?.closest("section")?.querySelector("table")?.offsetParent,
      pre: (() => {
        const pre = document.querySelector("pre");
        return pre ? pre.scrollWidth <= pre.clientWidth + 1 : false;
      })(),
    }));
    check(`${loc} @${w}px: no horizontal page overflow`, m.sw <= m.cw, `${m.sw} > ${m.cw}`);
    check(`${loc} @${w}px: comparison table shown`, m.table);
    check(`${loc} @${w}px: UTM example fits without scrolling`, m.pre);
    if (loc === "/" || loc === "/vi") await p3.screenshot({ path: path.join(OUT, `layout-${loc === "/" ? "en" : "vi"}-${w}.png`), fullPage: true });
    await p3.close();
  }
}

// ---------- 10. Donation link (PayPal.Me): conditional thank-you only after the link was opened ----------
if (process.env.NEXT_PUBLIC_PAYPAL_ME_HANDLE !== "off" && process.env.NEXT_PUBLIC_DONATIONS_CHECKOUT !== "true") {
  const p4 = await context.newPage();
  await p4.route("https://www.paypal.com/**", (r) => r.fulfill({ status: 200, body: "stub" }));
  await p4.goto(BASE + "/", { waitUntil: "networkidle" });
  const link = p4.getByRole("link", { name: "Donate via PayPal" });
  const status = p4.locator("#support [role=status]");
  check("Donation link points to PayPal.Me", (await link.getAttribute("href"))?.startsWith("https://www.paypal.com/paypalme/") ?? false, await link.getAttribute("href"));
  check("No thank-you before the link is used", ((await status.textContent()) ?? "") === "");
  const [popup] = await Promise.all([p4.waitForEvent("popup"), link.click()]);
  await popup.close();
  check("Conditional thank-you after opening PayPal", ((await status.textContent()) ?? "").startsWith("If you chipped in, thank you"), await status.textContent());
  await p4.close();
}

// ---------- 11. Info ("i") controls: click/tap and keyboard, never hover-only ----------
{
  const p5 = await context.newPage();
  await p5.goto(BASE + "/", { waitUntil: "networkidle" });
  const svgInfo = p5.getByRole("button", { name: "More information: Download SVG" });
  const panelId = await svgInfo.getAttribute("aria-controls");
  const panel = p5.locator(`[id="${panelId}"]`);
  check("SVG details are hidden behind an info button", (await svgInfo.getAttribute("aria-expanded")) === "false" && !(await panel.isVisible()));
  await svgInfo.click();
  check("Info button opens its panel on click", (await svgInfo.getAttribute("aria-expanded")) === "true" && (await panel.textContent())?.includes("SVG is a vector format"));
  await svgInfo.press("Escape");
  check("Escape closes the info panel", !(await panel.isVisible()));
  const logoInfo = p5.getByRole("button", { name: "More information: Logo" });
  await logoInfo.focus();
  await p5.keyboard.press("Enter");
  check("Info button works with the keyboard", (await logoInfo.getAttribute("aria-expanded")) === "true");
  check("Logo formats and size limit stay visible", await p5.getByText("PNG, JPG, WebP, GIF or SVG, up to 5 MB").isVisible());
  check("Scan-test reminder stays visible", await p5.getByText("Before you print, test-scan with at least two phones.").isVisible());
  check("History shared-device warning stays visible", await p5.getByText("Anyone who uses this browser profile can see saved codes.").isVisible());
  await p5.close();
}

// ---------- 12. Interaction glow: hover on desktop, focus ring for keyboard, no sticky hover on touch ----------
{
  const shadow = (loc) => loc.evaluate((el) => getComputedStyle(el).boxShadow);
  const p6 = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await p6.goto(BASE + "/", { waitUntil: "networkidle" });
  const tab = p6.getByRole("tab", { name: "Wi-Fi", exact: true });
  const restTab = await shadow(tab);
  await tab.hover();
  await p6.waitForTimeout(250);
  const hoverTab = await shadow(tab);
  check("Desktop: tab glows on hover", restTab === "none" && hoverTab !== "none", `${restTab} -> ${hoverTab}`);
  await p6.mouse.move(5, 5);
  await p6.waitForTimeout(250);
  check("Desktop: glow goes away after hover", (await shadow(tab)) === "none");
  const selectedTab = p6.getByRole("tab", { name: "URL / Link", exact: true });
  check("Selected tab keeps a distinct state", (await shadow(selectedTab)) !== "none");
  const donate = p6.locator("#support .glow-card");
  check("Donation card has no glow at rest", (await shadow(donate)) === "none");
  await donate.hover();
  await p6.waitForTimeout(250);
  check("Donation card glows on hover", (await shadow(donate)) !== "none");
  await p6.locator("summary:has(#compare-heading)").click();
  const table = p6.locator(".glow-card[role=region]");
  await p6.mouse.move(5, 5);
  await p6.waitForTimeout(250);
  check("Comparison table has no glow at rest", (await shadow(table)) === "none");
  await table.hover();
  await p6.waitForTimeout(250);
  check("Comparison table glows on hover", (await shadow(table)) !== "none");
  // Keyboard focus: outline (not glow alone)
  await p6.locator("body").click({ position: { x: 2, y: 400 } });
  await tab.focus();
  await p6.keyboard.press("ArrowRight");
  await p6.keyboard.press("ArrowLeft");
  const focused = await p6.evaluate(() => {
    const el = document.activeElement;
    const cs = getComputedStyle(el);
    return { visible: el.matches(":focus-visible"), outline: cs.outlineStyle, width: cs.outlineWidth };
  });
  check("Keyboard focus shows an outline ring", focused.visible && focused.outline !== "none" && focused.width !== "0px", JSON.stringify(focused));
  await p6.close();

  const touch = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p7 = await touch.newPage();
  await p7.goto(BASE + "/", { waitUntil: "networkidle" });
  const opt = p7.getByText("Rounded", { exact: true }).first();
  await opt.scrollIntoViewIfNeeded();
  const restOpt = await shadow(opt);
  await opt.tap();
  await p7.waitForTimeout(400);
  const afterTap = await shadow(opt);
  const other = p7.getByText("Extra rounded", { exact: true }).first();
  await other.tap();
  await p7.waitForTimeout(400);
  check("Touch: tapped option becomes selected, then no stuck glow after another choice", restOpt === "none" && afterTap !== "none" && (await shadow(opt)) === "none", `${restOpt} | ${afterTap} | ${await shadow(opt)}`);
  const hoverMatches = await p7.evaluate(() => matchMedia("(hover: hover) and (pointer: fine)").matches);
  check("Touch: hover glow rules do not apply", !hoverMatches);
  await touch.close();
}

// ---------- 13. Static column frame on use, toggle-glow guide steps, glowing open FAQ questions ----------
{
  const p8 = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await p8.goto(BASE + "/", { waitUntil: "networkidle" });
  const css = (loc, prop) => loc.evaluate((el, pr) => getComputedStyle(el)[pr], prop);
  await p8.locator("summary:has(#compare-heading)").click();
  const col = p8.locator(".static-col").first();
  await p8.mouse.move(5, 5);
  await p8.waitForTimeout(250);
  const rest = await css(col, "borderLeftColor");
  await p8.locator(".glow-card[role=region]").hover();
  await p8.waitForTimeout(300);
  const used = await css(col, "borderLeftColor");
  check("Static column: no frame at rest, framed while the table is used", rest === "rgba(0, 0, 0, 0)" && used !== rest, `${rest} -> ${used}`);

  await p8.locator("summary:has(#testing-heading)").click();
  const step = p8.locator("#testing-heading").locator("xpath=ancestor::section").getByRole("button").first();
  await step.click();
  const on = (await step.getAttribute("aria-pressed")) === "true" && (await css(step, "boxShadow")) !== "none";
  await step.click();
  await p8.mouse.move(5, 5);
  await p8.waitForTimeout(250);
  const off = (await step.getAttribute("aria-pressed")) === "false" && (await css(step, "boxShadow")) === "none";
  check("Printing guide step: first tap glows, second tap turns it off", on && off);

  await p8.locator("summary:has(#faq-heading)").click();
  const q = p8.locator("#faq details details").first();
  const closed = await css(q, "boxShadow");
  await q.locator(":scope > summary").click();
  await p8.mouse.move(5, 5);
  await p8.waitForTimeout(250);
  const opened = await css(q, "boxShadow");
  await q.locator(":scope > summary").click();
  await p8.mouse.move(5, 5);
  await p8.waitForTimeout(250);
  check("FAQ question glows only while open", closed === "none" && opened !== "none" && (await css(q, "boxShadow")) === "none");
  await p8.close();
}

// ---------- 14. Download filenames and one download per user action ----------
{
  const p9 = await context.newPage();
  const names = [];
  p9.on("download", (d) => names.push(d.suggestedFilename()));
  await p9.goto(BASE + "/", { waitUntil: "networkidle" });
  await p9.getByLabel("Website URL", { exact: true }).fill("https://user:pw@www.YouTube.com/watch?v=abc#t");
  await p9.getByText("Add UTM campaign parameters").click();
  await p9.getByLabel("utm_campaign").fill("secret_campaign");
  await waitPreview(p9);
  const stamp = /^\d{6}-\d{6}$/;
  const before = new Date();
  await p9.getByRole("button", { name: "Download PNG", exact: true }).click();
  await p9.waitForTimeout(1500);
  const n = names.at(-1) ?? "";
  const m = /^noredirectqr-(.+)-(\d{6}-\d{6})\.png$/.exec(n);
  const pad = (x) => String(x).padStart(2, "0");
  const ts = (d) => `${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  check(
    "URL filename: noredirectqr-{hostname}-{YYMMDD-HHmmss}.png with click time",
    !!m && m[1] === "www-youtube-com" && stamp.test(m[2]) && m[2] >= ts(new Date(before.getTime() - 1000)) && m[2] <= ts(new Date()),
    n,
  );
  check("URL filename has no path, query, UTM, fragment or credentials", !/watch|abc|utm|secret|campaign|user|pw|#|\?/.test(n), n);

  const count = async (fn) => {
    const start = names.length;
    await fn();
    await p9.waitForTimeout(2000);
    return names.slice(start);
  };
  let got = await count(() => p9.getByRole("button", { name: "Download SVG", exact: true }).dblclick());
  check("Double-click Download SVG gives exactly one .svg download", got.length === 1 && got[0].endsWith(".svg"), JSON.stringify(got));
  got = await count(() => p9.getByRole("button", { name: "Download PNG", exact: true }).click({ clickCount: 3, delay: 20 }));
  check("Triple-click Download PNG gives exactly one download", got.length === 1, JSON.stringify(got));
  got = await count(() => p9.getByTestId("quick-png").dblclick());
  check("Double-click quick PNG gives exactly one download", got.length === 1, JSON.stringify(got));

  await p9.getByRole("tab", { name: "Wi-Fi", exact: true }).click();
  await p9.getByLabel("Network name (SSID)", { exact: true }).fill("HomeNet");
  await p9.getByLabel("Password", { exact: true }).fill("SECRET-PASS");
  await waitPreview(p9);
  got = await count(() => p9.getByRole("button", { name: "Download SVG", exact: true }).click());
  check("Wi-Fi filename uses the type, not the network name or password", /^noredirectqr-wifi-\d{6}-\d{6}\.svg$/.test(got[0] ?? ""), got[0]);
  await p9.close();
}

// ---------- 15. English landing pages: embedded generator, content, FAQ, links, layout ----------
{
  const slugs = ["no-expiration", "no-sign-up", "safe-private-qr", "guide/qr-code-not-working-after-printing"];
  const lp = await context.newPage();
  const errs = [];
  const leaks = [];
  lp.on("console", (m) => m.type() === "error" && errs.push(m.text()));
  lp.on("pageerror", (e) => errs.push(e.message));
  lp.on("request", (r) => /LANDING-MARKER/.test(decodeURIComponent(r.url())) && leaks.push(r.url()));
  const names = [];
  lp.on("download", (d) => names.push(d.suggestedFilename()));
  await lp.goto(BASE + "/no-expiration", { waitUntil: "networkidle" });
  await lp.getByLabel("Website URL", { exact: true }).fill("https://example.com/menu?ref=LANDING-MARKER");
  await waitPreview(lp);
  const enc = await lp.getByTestId("qr-preview").isVisible();
  await lp.getByRole("button", { name: "Download PNG", exact: true }).click();
  await lp.waitForTimeout(1500);
  check("Landing page generator renders a preview and downloads one PNG", enc && names.length === 1 && /^noredirectqr-example-com-\d{6}-\d{6}\.png$/.test(names[0]), names.join(","));
  check("Landing page generator keeps content in the browser", leaks.length === 0, leaks.join(" "));
  await lp.getByRole("link", { name: "Create your QR code" }).click();
  await lp.waitForTimeout(300);
  check("Landing CTA jumps to the embedded generator", (await lp.evaluate(() => location.hash)) === "#generator");
  const sections = lp.getByTestId("landing-content").locator(":scope > section > details");
  const nSec = await sections.count();
  const anyOpen = await sections.evaluateAll((ds) => ds.some((d) => d.open));
  await sections.first().locator(":scope > summary").click();
  check("Landing article sections are collapsible and closed by default", nSec >= 5 && !anyOpen && (await sections.first().evaluate((d) => d.open)), `sections=${nSec}`);
  const faqBlock = lp.locator("#faq > details");
  const q = lp.locator("#faq details details").first();
  check("Landing FAQ block is closed by default", !(await faqBlock.evaluate((d) => d.open)));
  await faqBlock.locator(":scope > summary").click();
  await q.locator("summary").click();
  check("Landing FAQ block opens, then a question opens on click", (await faqBlock.evaluate((d) => d.open)) && (await q.evaluate((d) => d.open)));
  check("Related guides stay visible without opening anything", await lp.getByRole("navigation", { name: "Related guides" }).getByRole("link").first().isVisible());
  check("Landing breadcrumb links home", (await lp.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Home" }).getAttribute("href")) === "/");
  // The language menu has no translated version to offer, so it points to each locale's home page.
  check("Language menu on an English-only page links to the locale home", (await lp.locator('a[hreflang="vi"]').first().getAttribute("href")) === "/vi");
  for (const s of slugs) {
    await lp.goto(BASE + "/" + s, { waitUntil: "networkidle" });
    const ok = (await lp.locator("h1").count()) === 1 && (await lp.locator("#generator").isVisible()) && (await lp.getByTestId("landing-content").isVisible());
    const related = await lp.getByRole("navigation", { name: "Related guides" }).getByRole("link").count();
    check(`/${s}: one H1, generator, content and 3 related links`, ok && related === 3, `related=${related}`);
  }
  await lp.close();
  for (const w of [320, 390, 768, 1280]) {
    const pw = await browser.newPage({ viewport: { width: w, height: 900 } });
    const over = [];
    for (const s of slugs) {
      await pw.goto(BASE + "/" + s, { waitUntil: "networkidle" });
      const sw = await pw.evaluate(() => document.documentElement.scrollWidth);
      if (sw > w + 1) over.push(`${s}:${sw}`);
    }
    check(`Landing pages have no horizontal overflow at ${w}px`, over.length === 0, over.join(" "));
    await pw.close();
  }
  check("Landing pages have no console errors", errs.length === 0, errs.join(" | "));
}

// ---------- 16. Header Guide/FAQ links: land below the sticky header and open the section ----------
{
  for (const w of [1280, 390]) {
    const pn = await browser.newPage({ viewport: { width: w, height: 900 } });
    for (const [start, hash] of [["/", "guides"], ["/", "faq"], ["/no-sign-up", "guides"], ["/no-sign-up", "faq"], ["/vi", "guides"], ["/vi", "faq"]]) {
      await pn.goto(BASE + start, { waitUntil: "networkidle" });
      if (w < 768) await pn.locator("header details summary").last().click();
      const prefix = start === "/vi" ? "/vi/" : "/";
      await pn.locator(`header nav a[href="${prefix}#${hash}"]`).filter({ visible: true }).first().click();
      await pn.waitForTimeout(1500);
      if (w < 768) check(`${w}px ${start} → #${hash}: mobile menu closes after the tap`, !(await pn.locator("header details").last().evaluate((d) => d.open)));
      const r = await pn.evaluate((id) => {
        const el = document.getElementById(id);
        const top = el.getBoundingClientRect().top;
        const header = document.querySelector("header").getBoundingClientRect().bottom;
        const outer = [...el.querySelectorAll("details")].filter((d) => !el.contains(d.parentElement.closest("details")));
        return { top, header, outerOpen: outer.length > 0 && outer.every((d) => d.open), innerOpen: el.querySelectorAll("details details[open]").length };
      }, hash);
      if (hash === "guides") {
        const cards = await pn.locator("#guides a").filter({ visible: true }).count();
        const compareOpen = await pn.evaluate(() => document.querySelector("#guide details")?.open ?? false);
        check(`${w}px ${start} → #guides shows the 4 guide links, guide sections stay closed`, cards === 4 && !compareOpen, `cards=${cards}`);
      }
      check(
        `${w}px ${start} → #${hash}: below the header, section opened, questions closed`,
        r.top >= r.header && r.top <= r.header + 40 && r.outerOpen && r.innerOpen === 0,
        JSON.stringify(r),
      );
    }
    await pn.close();
  }
}

check("No console errors and no content in network requests", consoleErrors.length === 0, consoleErrors.join(" | "));
await browser.close();

fs.writeFileSync(path.join(OUT, "e2e-results.json"), JSON.stringify(results, null, 2));
console.log(`\n${results.length - failures}/${results.length} checks passed`);
process.exit(failures ? 1 : 0);
