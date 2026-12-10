import { PrismaClient } from "@prisma/client";

// Every e2e run signs up from the same loopback address. Clear the anonymous throttle
// so repeated local runs do not trip the sign-up limit. Never point this at production.
export default async function globalSetup() {
  if (process.env.E2E_BASE_URL && !process.env.E2E_ALLOW_REMOTE_RESET) return;
  const prisma = new PrismaClient();
  try {
    await prisma.rateLimitEvent.deleteMany({});
  } finally {
    await prisma.$disconnect();
  }
}
