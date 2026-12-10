import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import { clientIpFrom } from "../src/lib/client-ip";
import { prisma } from "../src/lib/db";
import { assertAllowedFile, contentMatchesType } from "../src/lib/files";
import { en, es } from "../src/lib/i18n";
import { securityHeaders } from "../src/lib/security-headers";
import { authenticate } from "../src/lib/services/accounts";
import { createDocument } from "../src/lib/services/work";
import { assertNotThrottled, consumeThrottle, pruneThrottleEvents, releaseThrottle, THROTTLES } from "../src/lib/services/throttle";
import { createCompany } from "./helpers";

const headersOf = (map: Record<string, string>) => (name: string) => map[name] ?? null;

describe("launch hardening", () => {
  it("prefers the platform client-IP header over caller-controlled X-Forwarded-For", () => {
    expect(clientIpFrom(headersOf({ "x-forwarded-for": "6.6.6.6, 10.0.0.1", "x-nf-client-connection-ip": "203.0.113.9" }))).toBe("203.0.113.9");
    expect(clientIpFrom(headersOf({ "x-forwarded-for": "198.51.100.4, 10.0.0.1" }))).toBe("198.51.100.4");
    expect(clientIpFrom(headersOf({ "x-real-ip": "2001:db8::1" }))).toBe("2001:db8::1");
    expect(clientIpFrom(headersOf({ "x-real-ip": "<script>" }))).toBe("c");
    expect(clientIpFrom(headersOf({}))).toBe("unknown");
  });

  it("throttles an address after the bucket limit and prunes old rows", async () => {
    const { limit } = THROTTLES.sign_up_ip;
    for (let i = 0; i < limit; i += 1) await consumeThrottle("sign_up_ip", "198.51.100.7");
    await expect(assertNotThrottled("sign_up_ip", "198.51.100.7")).rejects.toMatchObject({ code: "rate_limited" });
    await expect(consumeThrottle("sign_up_ip", "198.51.100.7")).rejects.toMatchObject({ code: "rate_limited" });
    await expect(assertNotThrottled("sign_up_ip", "198.51.100.8")).resolves.toBeUndefined();
    const stored = await prisma.rateLimitEvent.findFirstOrThrow();
    expect(stored.key).not.toContain("198.51");
    expect(stored.key).toMatch(/^[a-f0-9]{64}$/);
    await prisma.rateLimitEvent.updateMany({ data: { createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) } });
    const pruned = await pruneThrottleEvents();
    expect(pruned.events).toBe(limit);
  });

  it("holds the cap under concurrent requests and lets a released slot be reused", async () => {
    const { limit } = THROTTLES.password_reset_ip;
    const results = await Promise.allSettled(Array.from({ length: limit + 8 }, () => consumeThrottle("password_reset_ip", "192.0.2.77")));
    const granted = results.filter((result) => result.status === "fulfilled");
    expect(granted).toHaveLength(limit);
    await releaseThrottle((granted[0] as PromiseFulfilledResult<string>).value);
    await expect(consumeThrottle("password_reset_ip", "192.0.2.77")).resolves.toEqual(expect.any(String));
  });

  it("stops password spraying across many emails from one address", async () => {
    const admin = await createCompany();
    const ip = "203.0.113.50";
    for (let i = 0; i < THROTTLES.sign_in_ip.limit; i += 1) {
      expect(await authenticate(`nobody-${i}@example.com`, "Wrong-Pass-1", ip)).toBeNull();
    }
    await expect(authenticate(admin.email, "Correct-Horse-1", ip)).rejects.toMatchObject({ code: "rate_limited" });
    const user = await authenticate(admin.email, "Correct-Horse-1", "203.0.113.51");
    expect(user?.id).toBe(admin.userId);
  });

  it("rejects uploads whose bytes do not match the declared type", async () => {
    const html = Buffer.from("<!doctype html><script>alert(1)</script>");
    expect(contentMatchesType("text/plain", html)).toBe(false);
    expect(contentMatchesType("application/pdf", html)).toBe(false);
    expect(contentMatchesType("application/pdf", Buffer.from("%PDF-1.7\n"))).toBe(true);
    expect(contentMatchesType("image/png", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe(true);
    expect(contentMatchesType("image/jpeg", Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
    expect(contentMatchesType("image/webp", Buffer.from("RIFF\0\0\0\0WEBPVP8 "))).toBe(true);
    expect(contentMatchesType("text/plain", Buffer.from("Tailgate notes\nPPE checked"))).toBe(true);
    expect(() => assertAllowedFile("image/png", 10, Buffer.from("not a png"))).toThrow();

    const admin = await createCompany();
    await expect(
      createDocument(admin, { projectId: "", title: "Spoofed", category: "other", description: "" }, {
        name: "evil.pdf",
        mimeType: "application/pdf",
        bytes: html,
      }),
    ).rejects.toMatchObject({ code: "file_type" });
  });

  it("sends HSTS and keeps framing blocked", () => {
    const keys = Object.fromEntries(securityHeaders.map((header) => [header.key, header.value]));
    expect(keys["Strict-Transport-Security"]).toMatch(/max-age=\d{7,}/);
    expect(keys["X-Frame-Options"]).toBe("DENY");
    expect(keys["X-Content-Type-Options"]).toBe("nosniff");
  });

  it("has no duplicate translation keys and every key has Spanish text", () => {
    const source = readFileSync("src/lib/i18n.ts", "utf8");
    const keys = [...source.matchAll(/^\s*\["([a-zA-Z0-9_.]+)",/gm)].map((match) => match[1]);
    const duplicates = keys.filter((key, index) => keys.indexOf(key) !== index);
    expect(duplicates).toEqual([]);
    for (const key of Object.keys(en)) {
      expect((es as Record<string, string>)[key], key).toBeTruthy();
    }
    expect(en["errors.rate_limited" as keyof typeof en]).not.toMatch(/phone|15 minutes/);
  });
});
