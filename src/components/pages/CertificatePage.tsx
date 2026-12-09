import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "@/components/ui/AppLink";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { brandName, certificateRoute, getCertificates, getCertificateView, getSite, type CertificateView } from "@/lib/content";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { localizedRoute, type Locale } from "@/lib/i18n/config";
import { ogBase, pageAlternates } from "@/lib/seo";
import { absoluteUrl, asset } from "@/lib/url";
import { container } from "@/components/ui/styles";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { fill } from "@/components/ui/format";
import { ShieldCheck, ArrowBack, External } from "@/components/ui/icons";
import { CertificateDocument } from "@/components/certificates/CertificateDocument";
import { CertificateActions } from "@/components/certificates/CertificateActions";
import { Stagger } from "@/components/motion/Reveal";

export function certificateStaticParams() {
  return getCertificates().map((c) => ({ course: c.course, slug: c.slug }));
}

const who = (c: CertificateView) => [c.salutation, c.name].filter(Boolean).join(" ");

function describe(c: CertificateView, locale: Locale) {
  return fill(getDictionary(locale).certificate.description, {
    who: who(c),
    course: c.courseData.title,
    partnerLabel: c.courseData.partnerLabel,
    partner: c.courseData.partner,
    date: c.issuedOn,
    brand: getSite(locale).name,
  });
}

export function certificateMetadata(locale: Locale, course: string, slug: string): Metadata {
  const cert = getCertificateView(locale, course, slug);
  if (!cert) return {};
  const t = getDictionary(locale).certificate;
  const site = getSite(locale);
  const url = absoluteUrl(cert.route);
  const title = fill(t.title, { name: cert.name, course: cert.courseData.titleEn });
  const description = describe(cert, locale);
  return {
    title,
    description,
    alternates: pageAlternates(certificateRoute(cert.course, cert.slug), locale),
    openGraph: {
      ...ogBase(locale),
      type: "article",
      url,
      title: `${title} – ${site.name}`,
      description,
      images: cert.photo
        ? [{ url: absoluteUrl(cert.photo), width: 1920, height: 1357, alt: fill(t.ogImageAlt, { name: cert.name }) }]
        : [{ url: absoluteUrl(cert.courseData.badge), width: 250, height: 250 }],
    },
    twitter: { card: cert.photo ? "summary_large_image" : "summary" },
  };
}

export async function CertificatePage({ locale, course, slug }: { locale: Locale; course: string; slug: string }) {
  const cert = getCertificateView(locale, course, slug);
  if (!cert) notFound();

  const site = getSite(locale);
  const t = getDictionary(locale);
  const ct = t.certificate;
  const c = cert.courseData;
  const verifyUrl = absoluteUrl(cert.route);
  const qrSvg = await QRCode.toString(verifyUrl, {
    type: "svg",
    margin: 0,
    errorCorrectionLevel: "M",
    color: { dark: "#14180f", light: "#ffffff" },
  });

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "EducationalOccupationalCredential",
    name: `${c.title} — ${cert.name}`,
    inLanguage: locale === "fa" ? "fa-IR" : "en",
    credentialCategory: "certificate",
    url: verifyUrl,
    dateCreated: cert.issuedOnIso,
    recognizedBy: { "@type": "EducationalOrganization", name: brandName("fa"), url: absoluteUrl(localizedRoute("/", locale)) },
    about: { "@type": "Course", name: c.title, alternateName: c.titleEn },
  };

  const details: { label: string; value: ReactNode }[] = [
    { label: ct.holder, value: who(cert) },
    { label: ct.altName, value: <span lang={cert.altLang.lang} dir={cert.altLang.dir}>{cert.altName}</span> },
    { label: ct.course, value: <Link href={c.route} className="font-bold text-brand-strong hover:underline underline-offset-4">{c.title}</Link> },
    { label: ct.partner, value: c.partner },
    { label: ct.issuedOn, value: cert.issuedOn },
    { label: ct.duration, value: c.duration },
  ];

  return (
    <div className={`${container} py-8 sm:py-12 print:max-w-none print:p-0`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <div className="motion-enter print:hidden">
        <Breadcrumbs
          label={t.common.breadcrumbs}
          items={[
            { label: t.common.home, href: localizedRoute("/", locale) },
            { label: t.common.certificates, href: localizedRoute("/certificates/", locale) },
            { label: c.titleEn, href: c.route },
            { label: cert.name },
          ]}
        />

        <div className="mt-6 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <span className="mt-1 inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-strong ring-1 ring-brand/30">
              <ShieldCheck className="size-6" />
            </span>
            <div>
              <h1 className="text-2xl font-black text-ink sm:text-3xl">{fill(ct.heading, { name: cert.name })}</h1>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-brand-strong">
                {fill(ct.valid, { brand: site.name })}
              </p>
            </div>
          </div>
          <CertificateActions
            url={verifyUrl}
            title={fill(ct.shareTitle, { name: cert.name, brand: site.name })}
            text={fill(ct.shareText, { name: cert.name, course: c.title })}
            labels={ct.actions}
          />
        </div>
      </div>

      {/* The sheet rises in gently; its badge and QR code pop a moment later (motion is off in print). */}
      <div className="motion-rise mt-8 [--enter-base:200ms] print:mt-0">
        <CertificateDocument cert={cert} locale={locale} verifyUrl={verifyUrl} qrSvg={qrSvg} />
      </div>

      <Stagger step={120} className="mt-12 grid gap-8 lg:grid-cols-[1.25fr_0.75fr] print:hidden">
        {cert.photo && (
          <figure>
            <div className="rounded-[1.75rem] border border-line bg-surface p-2.5 shadow-card sm:p-3">
              <div className="relative overflow-hidden rounded-[1.25rem] bg-surface-2">
                <Image
                  src={cert.photo}
                  alt={fill(ct.photoAlt, { name: cert.name, altName: cert.altName })}
                  width={1920}
                  height={1357}
                  sizes="(min-width: 1024px) 680px, 92vw"
                  className="h-auto w-full"
                />
              </div>
            </div>
            <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-ink-3">
              <span>{ct.photoCaption}</span>
              <a
                href={asset(cert.photo)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-bold text-brand-strong hover:underline underline-offset-4"
              >
                {ct.viewFull}
                <External className="size-4" />
                <span className="sr-only">{t.common.newWindow}</span>
              </a>
            </figcaption>
          </figure>
        )}

        <aside aria-labelledby="details-title" className="self-start rounded-card border border-line bg-surface p-6 shadow-card">
          <h2 id="details-title" className="text-lg font-black text-ink">
            {ct.detailsTitle}
          </h2>
          <dl className="mt-4 divide-y divide-line">
            {details.map((d) => (
              <div key={d.label} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
                <dt className="text-sm text-ink-3">{d.label}</dt>
                <dd className="font-semibold text-ink">{d.value}</dd>
              </div>
            ))}
            <div className="py-3">
              <dt className="text-sm text-ink-3">{ct.verifyUrl}</dt>
              <dd lang="en" dir="ltr" className="mt-1 break-all font-mono text-sm text-ink-2 rtl:text-end">
                {verifyUrl}
              </dd>
            </div>
          </dl>
          <Link
            href={c.route}
            className="mt-4 inline-flex items-center gap-2 font-bold text-brand-strong hover:underline underline-offset-4"
          >
            <ArrowBack className="size-4" />
            {ct.backToCourse}
          </Link>
        </aside>
      </Stagger>
    </div>
  );
}
