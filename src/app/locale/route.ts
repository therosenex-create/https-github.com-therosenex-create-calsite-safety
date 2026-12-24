import { NextResponse } from "next/server";
import { safeInternalPath } from "@/lib/locale-path";

export async function POST(request: Request) {
  const form = await request.formData();
  const locale = form.get("locale") === "es" ? "es" : "en";
  const next = safeInternalPath(String(form.get("next") ?? "/"));
  const response = new NextResponse(null, { status: 303, headers: { Location: next } });
  response.cookies.set("locale", locale, {
    path: "/",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });
  return response;
}
