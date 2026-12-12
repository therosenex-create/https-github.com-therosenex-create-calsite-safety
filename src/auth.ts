import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "./auth.config";
import { clientIpFrom } from "./lib/client-ip";
import { authenticate } from "./lib/services/accounts";
import { adminSignInTotp } from "./lib/services/mfa";

export const { auth, handlers, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      id: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        totp: { label: "Authenticator", type: "text" },
      },
      authorize: async (credentials, request) => {
        const email = String(credentials?.email ?? "");
        const password = String(credentials?.password ?? "");
        if (!email || !password) return null;
        const ip = request instanceof Request ? clientIpFrom((name) => request.headers.get(name)) : undefined;
        const user = await authenticate(email, password, ip);
        if (!user) return null;
        const totp = await adminSignInTotp(user.id, String(credentials?.totp ?? ""));
        if (totp !== "ok") return null;
        return { id: user.id, email: user.email, name: user.name, sessionVersion: user.sessionVersion };
      },
    }),
  ],
});
