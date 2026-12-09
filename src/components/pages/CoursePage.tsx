import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/ui/AppLink";
import { notFound } from "next/navigation";
import { courseRoute, getCertificateViews, getCourses, getCourseView, getSite } from "@/lib/content";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { localizedRoute, type Locale } from "@/lib/i18n/config";
import { ogBase, pageAlternates } from "@/lib/seo";
import { absoluteUrl } from "@/lib/url";
import { container, cardLift } from "@/components/ui/styles";
import { Reveal, Stagger } from "@/components/motion/Reveal";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Diamond, DiamondRule } from "@/components/ui/Diamond";
import { countLabel, fill } from "@/components/ui/format";
import { Calendar, Clock, Users, Sparkles, School, ArrowForward } from "@/components/ui/icons";
import { VerifyForm } from "@/components/certificates/VerifyForm";
import { TaughtBy } from "@/components/teachers/TaughtBy";

export function courseStaticParams() {
  return getCourses().map((c) => ({ course: c.slug }));
}

export function courseMetadata(locale: Locale, slug: string): Metadata {
  const course = getCourseView(slug, locale);
  if (!course) return {};
  const site = getSite(locale);
  const description = fill(getDictionary(locale).course.description, {
    title: course.title,
    partnerLabel: course.partnerLabel,
    partner: course.partner,
    date: course.heldOn,
  });
  return {
    title: course.title,
    description,
    alternates: pageAlternates(courseRoute(course.slug), locale),
    openGraph: {
      ...ogBase(locale),
      url: absoluteUrl(course.route),
      title: `${course.title} – ${site.name}`,
      description,
      images: [{ url: absoluteUrl(course.badge), width: 250, height: 250 }],
    },
  };
}

export function CoursePage({ locale, slug }: { locale: Locale; slug: string }) {
  const course = getCourseView(slug, locale);
  if (!course) notFound();
  const t = getDictionary(locale);
  const ct = t.course;
  const graduates = getCertificateViews(locale, course.slug);

  const stats = [
    { icon: Calendar, label: t.certificates.heldOn, value: course.heldOn },
    { icon: Clock, label: ct.duration, value: course.duration },
    { icon: Users, label: ct.graduates, value: countLabel(ct.graduateCount, graduates.length, locale) },
    { icon: Sparkles, label: ct.tools, value: countLabel(ct.toolCount, course.tools.length, locale) },
  ];

  return (
    <>
      <header className="relative overflow-hidden border-b border-line bg-surface-2/60">
        <div className="motif-lattice absolute inset-0 opacity-20" aria-hidden="true" />
        <div className={`${container} motion-enter relative py-10 sm:py-14`}>
          <Breadcrumbs
            label={t.common.breadcrumbs}
            items={[
              { label: t.common.home, href: localizedRoute("/", locale) },
              { label: t.common.certificates, href: localizedRoute("/certificates/", locale) },
              { label: course.titleEn },
            ]}
          />
          <div className="mt-8 flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p lang="en" dir="ltr" className="text-sm font-bold uppercase tracking-[0.2em] text-brand-strong rtl:text-end">
                {fill(ct.eyebrow, { course: course.titleEn })}
              </p>
              <h1 className="mt-3 text-3xl font-black leading-tight text-ink sm:text-4xl lg:text-5xl">{course.title}</h1>
              <p className="mt-4 flex items-center gap-2 text-lg text-ink-2">
                <School className="size-5 shrink-0 text-brand-strong" />
                {course.partnerLabel}
              </p>
            </div>
            <div className="relative mx-auto size-36 shrink-0 sm:size-44 lg:mx-0">
              <Diamond className="absolute inset-0 size-full text-secondary opacity-20" />
              <Image
                src={course.badge}
                alt={ct.badgeAlt}
                width={250}
                height={250}
                sizes="176px"
                preload
                className="relative size-full p-6 drop-shadow-lg"
              />
            </div>
          </div>

          <dl className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} className="rounded-2xl border border-line bg-surface p-4 shadow-card">
                <dt className="flex items-center gap-2 text-sm text-ink-3">
                  <s.icon className="size-4 text-brand-strong" />
                  {s.label}
                </dt>
                <dd className="mt-2 text-lg font-black text-ink">{s.value}</dd>
              </div>
            ))}
          </dl>
          <TaughtBy course={course.slug} locale={locale} className="mt-6" />
        </div>
      </header>

      {/* Tools */}
      <section aria-labelledby="tools-title" className="py-14 sm:py-16">
        <div className={container}>
          <Reveal>
            <h2 id="tools-title" className="text-2xl font-black text-ink">
              {ct.toolsTitle}
            </h2>
            <p className="mt-2 text-ink-2">{countLabel(ct.toolsLead, course.tools.length, locale)}</p>
          </Reveal>
          <Stagger as="ul" variant="pop" step={45} max={8} className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {course.tools.map((tool) => (
              <li key={tool.name} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 sm:p-4">
                <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5 ring-1 ring-line">
                  <Image src={tool.logo} alt="" width={64} height={64} sizes="44px" className="size-full object-contain" />
                </span>
                <span lang="en" dir="ltr" className="min-w-0 truncate font-bold text-ink">
                  {tool.name}
                </span>
              </li>
            ))}
          </Stagger>
        </div>
      </section>

      {/* Graduates */}
      <section aria-labelledby="grads-title" className="border-t border-line bg-surface-2/40 py-14 sm:py-16">
        <div className={container}>
          <Reveal className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 id="grads-title" className="text-2xl font-black text-ink">
                {ct.graduates}
              </h2>
              <p className="mt-2 text-ink-2">{countLabel(ct.graduatesLead, graduates.length, locale)}</p>
            </div>
            <div className="lg:w-96">
              <VerifyForm id="course-verify" locale={locale} compact />
            </div>
          </Reveal>

          {/* Each card reveals as it enters; cards entering together cascade (capped), so long lists never lag. */}
          <Stagger as="ul" step={80} max={5} className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {graduates.map((g) => (
              <li key={g.slug}>
                <Link
                  href={g.route}
                  className={`group flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface shadow-card hover:border-brand ${cardLift}`}
                >
                  <div className="relative aspect-[1920/1357] overflow-hidden border-b border-line bg-surface-2">
                    {g.photo ? (
                      <Image
                        src={g.photo}
                        alt={fill(ct.photoAlt, { name: g.name })}
                        fill
                        sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center">
                        <Diamond className="size-16 text-brand opacity-40" />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 items-center gap-3 p-4">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-lg font-black text-ink">
                        {g.salutation && <span className="me-1 text-sm font-semibold text-ink-3">{g.salutation}</span>}
                        {g.name}
                      </p>
                      <p lang={g.altLang.lang} dir={g.altLang.dir} className="truncate text-end text-sm text-ink-3">
                        {g.altName}
                      </p>
                    </div>
                    <ArrowForward className="size-5 shrink-0 text-ink-3 transition-transform group-hover:text-brand-strong rtl:group-hover:-translate-x-1 ltr:group-hover:translate-x-1" />
                  </div>
                </Link>
              </li>
            ))}
          </Stagger>
          <DiamondRule className="mt-14" />
        </div>
      </section>
    </>
  );
}
