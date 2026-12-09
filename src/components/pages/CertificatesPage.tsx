import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/ui/AppLink";
import { getCertificateViews, getCourseViews, getSite } from "@/lib/content";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { localizedRoute, type Locale } from "@/lib/i18n/config";
import { ogBase, pageAlternates } from "@/lib/seo";
import { absoluteUrl } from "@/lib/url";
import { PageHeader } from "@/components/ui/PageHeader";
import { container, cardLift } from "@/components/ui/styles";
import { Reveal, Stagger } from "@/components/motion/Reveal";
import { countLabel } from "@/components/ui/format";
import { Calendar, Clock, Users, ArrowForward, School } from "@/components/ui/icons";
import { CertificateSearch, type SearchEntry } from "@/components/certificates/CertificateSearch";

const ROUTE = "/certificates/";

export function certificatesMetadata(locale: Locale): Metadata {
  const t = getDictionary(locale).certificates;
  const site = getSite(locale);
  return {
    title: t.title,
    description: t.description,
    alternates: pageAlternates(ROUTE, locale),
    openGraph: {
      ...ogBase(locale),
      url: absoluteUrl(localizedRoute(ROUTE, locale)),
      title: `${t.title} – ${site.name}`,
      description: t.description,
    },
  };
}

export function CertificatesPage({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  const c = t.certificates;
  const courses = getCourseViews(locale);
  const entries: SearchEntry[] = getCertificateViews(locale).map((v) => ({
    route: v.route,
    name: v.name,
    altName: v.altName,
    altLang: v.altLang,
    salutation: v.salutation,
    courseTitle: v.courseData.title,
    issuedOn: v.issuedOn,
  }));

  return (
    <>
      <PageHeader
        eyebrow={c.eyebrow}
        title={c.title}
        image={{ src: "/images/2025/01/Photo-by-Tirachard-Kumtanom.jpg", position: "left 40%" }}
        lead={<p>{c.lead}</p>}
      />

      <section aria-label={c.searchAria} className="py-12 sm:py-16">
        <Reveal className={`${container} max-w-3xl`}>
          <CertificateSearch
            entries={entries}
            locale={locale}
            contactRoute={localizedRoute("/contact-us/", locale)}
            labels={t.search}
          />
        </Reveal>
      </section>

      <section aria-labelledby="courses-title" className="pb-8">
        <div className={container}>
          <Reveal className="flex items-end justify-between gap-4 border-b border-line pb-4">
            <h2 id="courses-title" className="text-2xl font-black text-ink">
              {c.coursesTitle}
            </h2>
            <span className="text-sm text-ink-3">{countLabel(c.courseCount, courses.length, locale)}</span>
          </Reveal>
          <Stagger as="ul" step={100} className="mt-8 grid gap-6 md:grid-cols-2">
            {courses.map((course) => {
              const count = getCertificateViews(locale, course.slug).length;
              return (
                <li key={course.slug}>
                  <Link
                    href={course.route}
                    className={`group relative flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface p-6 shadow-card hover:border-brand sm:p-8 ${cardLift}`}
                  >
                    <div className="flex items-start gap-4">
                      <Image
                        src={course.badge}
                        alt=""
                        width={250}
                        height={250}
                        sizes="64px"
                        className="size-16 shrink-0 transition-[rotate,scale] duration-500 ease-out motion-safe:group-hover:scale-105 motion-safe:group-hover:-rotate-6"
                      />
                      <div className="min-w-0">
                        <p lang="en" dir="ltr" className="text-xs font-bold uppercase tracking-widest text-brand-strong rtl:text-end">
                          {course.titleEn}
                        </p>
                        <h3 className="mt-1 text-xl font-black leading-8 text-ink">{course.title}</h3>
                        <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-2">
                          <School className="size-4 shrink-0" />
                          {course.partnerLabel}
                        </p>
                      </div>
                    </div>
                    <dl className="mt-6 grid grid-cols-3 gap-2 rounded-2xl bg-surface-2 p-3 text-center text-sm">
                      <div>
                        <dt className="sr-only">{c.heldOn}</dt>
                        <dd className="flex flex-col items-center gap-1 text-ink-2">
                          <Calendar className="size-4 text-brand-strong" />
                          {course.heldOn}
                        </dd>
                      </div>
                      <div>
                        <dt className="sr-only">{c.durationShort}</dt>
                        <dd className="flex flex-col items-center gap-1 text-ink-2">
                          <Clock className="size-4 text-brand-strong" />
                          {course.duration}
                        </dd>
                      </div>
                      <div>
                        <dt className="sr-only">{c.certificateCountLabel}</dt>
                        <dd className="flex flex-col items-center gap-1 text-ink-2">
                          <Users className="size-4 text-brand-strong" />
                          {countLabel(c.certificateCount, count, locale)}
                        </dd>
                      </div>
                    </dl>
                    <span className="mt-6 inline-flex items-center gap-2 font-bold text-brand-strong">
                      {c.viewGraduates}
                      <ArrowForward className="size-4 transition-transform rtl:group-hover:-translate-x-1 ltr:group-hover:translate-x-1" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </Stagger>
        </div>
      </section>
    </>
  );
}
