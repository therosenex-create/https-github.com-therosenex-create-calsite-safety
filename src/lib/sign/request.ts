import { headers } from "next/headers";
import { clientIpFrom } from "../client-ip";
import type { SignContext } from "../services/crew-sign";

export async function signContext(): Promise<SignContext> {
  const incoming = await headers();
  return {
    ip: clientIpFrom((name) => incoming.get(name)),
    userAgent: incoming.get("user-agent"),
    deviceId: incoming.get("cookie")?.match(/(?:^|;\s*)calsite_device=([^;]+)/)?.[1] ?? null,
  };
}
