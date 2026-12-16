import { describe, expect, it } from "vitest";
import { landingPages } from "@/lib/landing/pages";

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

describe("English landing pages", () => {
  it("has the four planned slugs", () => {
    expect(landingPages.map((p) => p.slug)).toEqual([
      "no-expiration",
      "no-sign-up",
      "safe-private-qr",
      "guide/qr-code-not-working-after-printing",
    ]);
  });

  for (const p of landingPages) {
    it(`${p.slug}: SEO limits, FAQ and substantial content`, () => {
      expect(p.title.length).toBeLessThanOrEqual(60);
      expect(p.description.length).toBeLessThanOrEqual(155);
      expect(p.faq.length).toBeGreaterThanOrEqual(4);
      const body = [
        p.lead,
        ...p.sections.flatMap((s) => [s.heading, ...(s.paragraphs ?? []), ...(s.items ?? []), ...(s.after ?? [])]),
        ...p.faq.flatMap((f) => [f.q, f.a]),
      ].join(" ");
      expect(words(body)).toBeGreaterThanOrEqual(550);
      // FAQ answers lead with a direct answer.
      for (const f of p.faq.slice(0, 4)) expect(f.a.length).toBeGreaterThan(40);
    });
  }

  it("never makes claims the product can't back", () => {
    const all = JSON.stringify(landingPages).toLowerCase();
    for (const banned of ["ad-free", "open source", "open-source", "100% safe", "guaranteed to scan", "works offline"]) {
      expect(all).not.toContain(banned);
    }
  });
});
