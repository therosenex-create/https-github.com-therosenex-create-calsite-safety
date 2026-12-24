import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FEATURE_SLUGS, featurePage } from "../src/lib/feature-catalog";
import { isMarketingPath, isSpanishPath, safeInternalPath, stripLocalePrefix, withLocalePrefix } from "../src/lib/locale-path";
import { marketingMetadata, PUBLIC_ORIGIN } from "../src/lib/seo";

function words(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

describe("Spanish marketing paths", () => {
  it("keeps English paths and prefixes Spanish marketing URLs", () => {
    expect(withLocalePrefix("/", "en")).toBe("/");
    expect(withLocalePrefix("/", "es")).toBe("/es");
    expect(withLocalePrefix("/features/iipp", "es")).toBe("/es/features/iipp");
    expect(withLocalePrefix("/sign-up?type=agency", "es")).toBe("/es/sign-up?type=agency");
    expect(stripLocalePrefix("/es/pricing")).toBe("/pricing");
    expect(isSpanishPath("/es/help")).toBe(true);
    expect(isMarketingPath("/es/features/tailgates")).toBe(true);
    expect(isMarketingPath("/es/sign-in")).toBe(true);
    expect(isMarketingPath("/app")).toBe(false);
    expect(safeInternalPath("https://evil.example")).toBe("/");
    expect(safeInternalPath("/\t/evil.example")).toBe("/");
    expect(safeInternalPath("/\n/evil.example")).toBe("/");
    expect(safeInternalPath("/%09/evil.example")).toBe("/");
    expect(safeInternalPath("/reset-password?token=abc")).toBe("/reset-password?token=abc");
    expect(safeInternalPath("/help?q=heat%20illness")).toBe("/help?q=heat%20illness");
    expect(safeInternalPath("/help?q=heat illness")).toBe("/");
    expect(safeInternalPath("/foo%20bar")).toBe("/");
  });
});

describe("marketing metadata", () => {
  it("sets canonical, hreflang, and a keyword homepage title", () => {
    const meta = marketingMetadata({
      locale: "en",
      path: "/",
      title: "FieldBrim | Construction Safety Software for California Contractors",
      description: "Construction safety software",
      absoluteTitle: true,
    });
    expect(meta.alternates?.canonical).toBe(`${PUBLIC_ORIGIN}/`);
    expect(meta.alternates?.languages).toMatchObject({
      "en-US": `${PUBLIC_ORIGIN}/`,
      "es-US": `${PUBLIC_ORIGIN}/es`,
      "x-default": `${PUBLIC_ORIGIN}/`,
    });
  });
});

describe("Spanish sign-in locale cookie", () => {
  it("stores Spanish only after credentials succeed", () => {
    const source = readFileSync("src/server/actions.ts", "utf8");
    const signIn = source.slice(source.indexOf("export async function signInAction"), source.indexOf("export async function signUpAction"));
    const signUp = source.slice(source.indexOf("export async function signUpAction"), source.indexOf("export async function forgotPasswordAction"));
    expect(signIn.indexOf("await persistSpanishLocaleAfterAuth()")).toBeGreaterThan(signIn.indexOf("await signIn("));
    expect(signUp.indexOf("await persistSpanishLocaleAfterAuth()")).toBeGreaterThan(signUp.indexOf("await signIn("));
    expect(signIn).toContain("redirect: false");
    expect(signIn).not.toMatch(/jar\.set\("locale", "es"/);
  });
});

describe("language switch refresh", () => {
  it("uses a full redirect so a Spanish URL can return to English", () => {
    const header = readFileSync("src/components/shell.tsx", "utf8");
    const route = readFileSync("src/app/locale/route.ts", "utf8");
    expect(header).toContain('action="/locale"');
    expect(route).toContain("Location: next");
    expect(route).toContain("safeInternalPath");
    expect(route).toContain('response.cookies.set("locale"');
  });
});

describe("feature pages", () => {
  it("covers the six verified feature pages with FAQs and substantial copy", () => {
    expect(FEATURE_SLUGS).toHaveLength(6);
    for (const slug of FEATURE_SLUGS) {
      const page = featurePage("en", slug);
      expect(page, slug).toBeTruthy();
      const text = [page!.lead, ...page!.sections.flatMap((section) => [section.heading, ...section.paragraphs]), ...page!.faqs.flatMap((faq) => [faq.question, faq.answer])].join(" ");
      expect(words(text), slug).toBeGreaterThanOrEqual(600);
      expect(page!.faqs.length).toBeGreaterThanOrEqual(3);
      expect(page!.shots.length).toBeGreaterThanOrEqual(2);
      expect(page!.shots.every((shot) => shot.src.includes("/marketing/v2/"))).toBe(true);
      expect(text.toLowerCase()).toMatch(/california/);
      expect(text.toLowerCase()).not.toMatch(/procore integration is available|soc 2 certified|offline capture|nationwide regulatory coverage is/);
      const spanish = featurePage("es", slug);
      expect(spanish, slug).toBeTruthy();
      expect(spanish!.shots.every((shot) => shot.src.includes("/marketing/v2/es/"))).toBe(true);
      expect(spanish!.faqs.length).toBeGreaterThanOrEqual(3);
    }
  });
});
