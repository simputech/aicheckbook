import { describe, expect, it } from "vitest";
import { resolvePartnerOffer, PARTNER_OFFERS } from "@/lib/ai/coaching";

// Test the pure, side-effect-free parts of coaching.ts
// (getProactiveMoment and findCheaperAlternative are AI calls — not unit-tested here)

describe("resolvePartnerOffer", () => {
  it("returns a known partner offer by slug", () => {
    const offer = resolvePartnerOffer("mint-mobile");
    expect(offer).not.toBeNull();
    expect(offer?.displayName).toBe("Mint Mobile");
    expect(offer?.url).toContain("mintmobile");
  });

  it("returns null for unknown slug", () => {
    expect(resolvePartnerOffer("nonexistent-partner")).toBeNull();
  });

  it("returns null for null input", () => {
    expect(resolvePartnerOffer(null)).toBeNull();
  });

  it("all partner offers have required fields", () => {
    for (const [slug, offer] of Object.entries(PARTNER_OFFERS)) {
      expect(offer.slug).toBe(slug);
      expect(offer.displayName.length).toBeGreaterThan(0);
      expect(offer.url).toMatch(/^https?:\/\//);
      expect(offer.savingDescription.length).toBeGreaterThan(0);
    }
  });
});
