import { headers } from "next/headers";
import { clientIpFrom } from "./client-ip";

export async function requestIp() {
  const incoming = await headers();
  return clientIpFrom((name) => incoming.get(name));
}
