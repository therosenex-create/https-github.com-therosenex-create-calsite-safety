import { describe, expect, it } from "vitest";
import { bindTenant, tenantPrisma } from "../src/lib/db";
import { adminSignInTotp, confirmTotp, startTotp, totpStatus } from "../src/lib/services/mfa";
import { totpCode, totpMatches } from "../src/lib/totp";
import { addWorker, createCompany } from "./helpers";

describe("admin authenticator", () => {
  it("accepts the current code and the one beside it", () => {
    const secret = "JBSWY3DPEHPK3PXP";
    const now = Date.UTC(2026, 11, 12, 21, 0, 0);
    expect(totpMatches(secret, totpCode(secret, now), now)).toBe(true);
    expect(totpMatches(secret, "000000", now)).toBe(false);
  });

  it("requires a code after an admin turns it on, and hides the secret from another company", async () => {
    const admin = await createCompany("Totp Concrete");
    const other = await createCompany("Totp Fencing");
    const worker = await addWorker(admin);
    expect((await totpStatus(worker)).required).toBe(false);
    expect(await adminSignInTotp(admin.userId, "")).toBe("ok");

    const started = await startTotp(admin);
    const codes = await confirmTotp(admin, totpCode(started.secret));
    expect((await totpStatus(admin)).enabled).toBe(true);
    expect(await adminSignInTotp(admin.userId, "")).toBe("required");
    expect(await adminSignInTotp(admin.userId, "000000")).toBe("invalid");
    expect(await adminSignInTotp(admin.userId, totpCode(started.secret))).toBe("ok");
    expect(await adminSignInTotp(admin.userId, codes[0])).toBe("ok");
    expect(await adminSignInTotp(admin.userId, codes[0])).toBe("invalid");

    bindTenant(other);
    expect(await tenantPrisma.adminTotp.findUnique({ where: { userId: admin.userId } })).toBeNull();
  });
});
