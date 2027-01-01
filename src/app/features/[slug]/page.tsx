import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MarketingPage } from "@/components/marketing-page";
import { FEATURE_SLUGS, featurePage } from "@/lib/feature-catalog";
import { getLocale } from "@/lib/session";

export function generateStaticParams() {
  return FEATURE_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const locale = await getLocale();
  const page = featurePage(locale, slug);
  if (!page) return { title: locale === "es" ? "Funciones" : "Features" };
  return { title: page.title, description: page.description };
}

export default async function FeatureDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const locale = await getLocale();
  const page = featurePage(locale, slug);
  if (!page) notFound();
  return (
    <MarketingPage locale={locale} title={page.title} lead={page.lead}>
      <div className="grid gap-4 md:grid-cols-2">
        {page.shots.slice(0, 1).map((shot) => (
          <figure key={shot.src} className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
            <Image className="h-auto w-full" src={shot.src} alt={shot.alt} width={1280} height={800} />
          </figure>
        ))}
      </div>
      {page.sections.map((section) => (
        <section key={section.heading} className="card">
          <h2 className="font-serif text-2xl text-navy">{section.heading}</h2>
          {section.paragraphs.map((paragraph) => (
            <p className="mt-3 text-sm leading-6" key={paragraph}>
              {paragraph}
            </p>
          ))}
        </section>
      ))}
      <section>
        <h2 className="font-serif text-2xl text-navy">{locale === "es" ? "Preguntas frecuentes" : "Frequently asked questions"}</h2>
        <dl className="mt-4 space-y-4">
          {page.faqs.map((faq) => (
            <div key={faq.question} className="card">
              <dt className="font-semibold text-navy">{faq.question}</dt>
              <dd className="mt-2 text-sm leading-6">{faq.answer}</dd>
            </div>
          ))}
        </dl>
      </section>
      <p className="flex flex-wrap gap-3">
        <Link className="btn" href="/sign-up">
          {locale === "es" ? "Crear empresa" : "Create company"}
        </Link>
        <Link className="btn-secondary" href="/contact">
          {locale === "es" ? "Contacto" : "Contact"}
        </Link>
        <Link className="btn-secondary" href="/features">
          {locale === "es" ? "Todas las funciones" : "All features"}
        </Link>
      </p>
    </MarketingPage>
  );
}
