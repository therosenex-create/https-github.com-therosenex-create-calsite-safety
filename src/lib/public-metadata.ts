import type { Metadata } from "next";
import { getLocale } from "@/lib/session";

export async function publicMetadata(titleEn: string, titleEs: string, descriptionEn: string, descriptionEs: string): Promise<Metadata> {
  const locale = await getLocale();
  return {
    title: locale === "es" ? titleEs : titleEn,
    description: locale === "es" ? descriptionEs : descriptionEn,
  };
}
