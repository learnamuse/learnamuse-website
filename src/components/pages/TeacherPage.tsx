import type { Metadata } from "next";
import type { ComponentType } from "react";
import Image from "next/image";
import Link from "@/components/ui/AppLink";
import { notFound } from "next/navigation";
import { hlsFor } from "@/lib/video";
import { VideoPlayer } from "@/components/ui/VideoPlayer";
import { TEACHER_PLACEHOLDER_SLUG } from "@/lib/schemas";
import {
  brandName,
  getPages,
  getSite,
  getTeachers,
  getTeacherView,
  getTeacherViews,
  teacherRoute,
  teachersRoute,
  type TeacherView,
} from "@/lib/content";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { LOCALE_META, localizedRoute, type Locale } from "@/lib/i18n/config";
import { ogBase, pageAlternates } from "@/lib/seo";
import { absoluteUrl } from "@/lib/url";
import { container, btnPrimary, btnSecondary, cardLift } from "@/components/ui/styles";
import { Reveal, Stagger } from "@/components/motion/Reveal";
import { CountUp } from "@/components/motion/CountUp";
import { Diamond, DiamondRule } from "@/components/ui/Diamond";
import { fill, localDigits } from "@/components/ui/format";
import {
  ArrowForward,
  Aparat,
  Award,
  Briefcase,
  Globe,
  GraduationCap,
  Info,
  Instagram,
  LinkedIn,
  ShieldCheck,
  Telegram,
} from "@/components/ui/icons";
import { Bear } from "@/components/bot/Bear";
import { TeacherHero } from "@/components/teachers/TeacherHero";
import { TeacherCard } from "@/components/teachers/TeacherCard";
import styles from "@/components/teachers/teachers.module.css";

/** Slugs of the teachers that get a page in this build (published, plus drafts in previews). */
/**
 * `output: "export"` fails on an empty list, so with no published teacher this emits one
 * placeholder (a not-found page) that scripts/prune-placeholders.ts deletes after the build.
 */
export function teacherStaticParams(): { slug: string }[] {
  const params = getTeachers().map((t) => ({ slug: t.slug }));
  return params.length ? params : [{ slug: TEACHER_PLACEHOLDER_SLUG }];
}

/** Plain text cut at a word boundary (meta descriptions, structured data). */
function clip(text: string, max: number): string {
  const s = text.replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trim()}…`;
}

/**
 * Search title and description. The title names the teacher with their first two subjects
 * ("سارا رضایی، آموزگار سواد هوش مصنوعی و نوشتن پرامپت"), the shape people search for; too long → name only.
 * The description is the tagline followed by the start of the bio (≤ 155 characters).
 */
function teacherSeo(teacher: TeacherView, locale: Locale) {
  const t = getDictionary(locale).teachers;
  const subjects = teacher.subjects.slice(0, 2).map((s) => s.text).join(t.subjectsJoin);
  const full = fill(t.metaTitle, { name: teacher.name, subjects });
  const title = full.length <= 60 ? full : fill(t.metaTitleShort, { name: teacher.name });
  const description = clip(`${teacher.tagline.text} ${teacher.bio.paragraphs[0] ?? ""}`, 155);
  return { title, description };
}

/** Without its own English text a teacher has no English alternate: only the Persian page is offered to search. */
function teacherAlternates(teacher: TeacherView, locale: Locale): NonNullable<Metadata["alternates"]> {
  const alternates = pageAlternates(teacherRoute(teacher.slug), locale);
  if (teacher.hasEnglish) return alternates;
  const languages = Object.fromEntries(
    Object.entries(alternates.languages ?? {}).filter(([lang]) => lang !== LOCALE_META.en.hreflang),
  );
  return { ...alternates, languages };
}

export function teacherMetadata(locale: Locale, slug: string): Metadata {
  const teacher = getTeacherView(locale, slug);
  if (!teacher) return {};
  const t = getDictionary(locale).teachers;
  const site = getSite(locale);
  const { title, description } = teacherSeo(teacher, locale);
  // Drafts are never indexed; an English page that only repeats the Persian text is followed but not indexed.
  const robots = teacher.isDraft
    ? { index: false, follow: false }
    : locale === "en" && !teacher.hasEnglish
      ? { index: false, follow: true }
      : undefined;
  const hero = getPages(locale).home.hero.image;
  return {
    title,
    description,
    alternates: teacherAlternates(teacher, locale),
    ...(robots ? { robots } : {}),
    openGraph: {
      ...ogBase(locale),
      type: "profile",
      url: absoluteUrl(teacher.route),
      title: `${title} – ${site.name}`,
      description,
      // No photo (or no consent for one): the site's hero image, so shared links still get a picture.
      images: teacher.photo
        ? [{ url: absoluteUrl(teacher.photo), alt: fill(t.ogImageAlt, { name: teacher.name }) }]
        : [{ url: absoluteUrl(hero), width: 1920, height: 1282 }],
    },
  };
}

type LinkKey = keyof TeacherView["links"];
const LINK_ICONS: Record<LinkKey, ComponentType<{ className?: string }>> = {
  telegram: Telegram,
  instagram: Instagram,
  linkedin: LinkedIn,
  aparat: Aparat,
  website: Globe,
};
const LINK_ORDER: LinkKey[] = ["telegram", "instagram", "linkedin", "aparat", "website"];

const KIND_ICONS: Record<TeacherView["timeline"][number]["kind"], ComponentType<{ className?: string }>> = {
  education: GraduationCap,
  experience: Briefcase,
  certificate: ShieldCheck,
  award: Award,
};

export function TeacherPage({ locale, slug }: { locale: Locale; slug: string }) {
  const teacher = getTeacherView(locale, slug);
  if (!teacher) notFound();

  const d = getDictionary(locale);
  const t = d.teachers;
  const site = getSite(locale);
  const name = teacher.name;

  const stats = [
    ...(teacher.yearsExperience ? [{ key: "years" as const, value: teacher.yearsExperience }] : []),
    ...teacher.stats,
  ];
  const links = LINK_ORDER.flatMap((k) => (teacher.links[k] ? [{ key: k, href: teacher.links[k] as string }] : []));
  const others = getTeacherViews(locale)
    .filter((x) => x.slug !== teacher.slug)
    .slice(0, 3);
  const years = (e: TeacherView["timeline"][number]) => {
    if (!e.year) return null;
    if (!e.until) return localDigits(e.year, locale);
    return fill(t.yearRange, {
      from: localDigits(e.year, locale),
      to: e.until === "present" ? t.present : localDigits(e.until, locale),
    });
  };
  const quote = teacher.philosophy && (teacher.philosophy.lang === "fa" ? ["«", "»"] : ["“", "”"]);

  // Google's profile-page markup: ProfilePage → Person, with a breadcrumb trail.
  const pageUrl = absoluteUrl(teacher.route);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: pageUrl,
    name: teacherSeo(teacher, locale).title,
    inLanguage: LOCALE_META[locale].hreflang,
    dateModified: teacher.updatedOn,
    mainEntity: {
      "@type": "Person",
      "@id": `${pageUrl}#person`,
      name,
      alternateName: teacher.altName,
      ...(teacher.salutation ? { honorificPrefix: teacher.salutation } : {}),
      jobTitle: teacher.role.text,
      description: clip(teacher.bio.paragraphs.join(" "), 300),
      url: pageUrl,
      knowsAbout: teacher.subjects.map((s) => s.text),
      ...(teacher.languages.length ? { knowsLanguage: teacher.languages } : {}),
      worksFor: { "@type": "EducationalOrganization", name: brandName(locale), url: absoluteUrl(localizedRoute("/", locale)) },
      ...(teacher.photo ? { image: absoluteUrl(teacher.photo) } : {}),
      ...(links.length ? { sameAs: links.map((l) => l.href) } : {}),
    },
    breadcrumb: {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: d.common.home, item: absoluteUrl(localizedRoute("/", locale)) },
        { "@type": "ListItem", position: 2, name: d.common.teachers, item: absoluteUrl(localizedRoute(teachersRoute(), locale)) },
        { "@type": "ListItem", position: 3, name, item: pageUrl },
      ],
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      {teacher.isDraft && (
        <div role="note" className="border-b border-secondary/50 bg-secondary-soft">
          <div className={`${container} flex items-start gap-3 py-3 text-sm leading-6 text-ink`}>
            <Info className="mt-0.5 size-5 shrink-0 text-ink" />
            <p>
              <strong className="font-black">{t.draftBanner.title}</strong> <span className="text-ink-2">{t.draftBanner.body}</span>
            </p>
          </div>
        </div>
      )}

      <TeacherHero teacher={teacher} locale={locale} />

      {/* Stats band */}
      {stats.length >= 2 && (
        <section aria-label={fill(t.statsAria, { name })} className="border-b border-line bg-surface">
          <Stagger
            as="dl"
            variant="pop"
            step={90}
            className={`${container} grid grid-cols-2 gap-3 py-8 sm:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] sm:gap-4 sm:py-10`}
          >
            {stats.map((s) => (
              <div
                key={s.key}
                className="relative flex flex-col-reverse items-center overflow-hidden rounded-2xl border border-line bg-surface-2/50 px-4 py-5 text-center"
              >
                <Diamond className="absolute -end-3 -top-3 size-12 text-brand opacity-10" />
                <dt className="mt-1 text-sm font-semibold text-ink-3">{t.stats[s.key]}</dt>
                <dd className="text-3xl font-black text-ink sm:text-4xl">
                  <CountUp value={s.value} locale={locale} />
                </dd>
              </div>
            ))}
          </Stagger>
        </section>
      )}

      {/* About */}
      <section aria-labelledby="about-title" className="py-14 sm:py-20">
        <div className={container}>
          <Reveal className="max-w-3xl">
            <h2 id="about-title" className="flex items-center gap-2 text-2xl font-black text-ink sm:text-3xl">
              <Diamond className="size-4 text-brand" />
              {fill(t.aboutTitle, { name })}
            </h2>
            <div lang={teacher.bio.lang} dir={teacher.bio.dir} className="mt-6 space-y-5 text-base leading-8 text-ink-2 sm:text-lg sm:leading-9">
              {teacher.bio.paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </Reveal>

          {teacher.philosophy && quote && (
            <Reveal
              as="figure"
              className="relative mt-12 overflow-hidden rounded-card bg-brand-soft px-6 py-10 sm:px-12 sm:py-14"
            >
              <div className="motif-lattice absolute inset-0 opacity-25" aria-hidden="true" />
              <Diamond className="absolute -bottom-10 -end-10 size-44 rotate-12 text-brand opacity-15" />
              <div className="relative max-w-4xl">
                <p className="flex items-center gap-2 text-sm font-bold text-brand-strong">
                  <Diamond className="size-5 text-brand" />
                  {t.philosophyLabel}
                </p>
                <blockquote
                  lang={teacher.philosophy.lang}
                  dir={teacher.philosophy.dir}
                  className="mt-5 text-2xl font-black leading-snug text-ink sm:text-3xl sm:leading-snug lg:text-4xl lg:leading-snug"
                >
                  <p>
                    <span aria-hidden="true" className="text-brand-strong">{quote[0]}</span>
                    {teacher.philosophy.text}
                    <span aria-hidden="true" className="text-brand-strong">{quote[1]}</span>
                  </p>
                </blockquote>
                <figcaption className="mt-6 text-lg font-bold text-ink-2">
                  —{" "}
                  <span className="relative inline-block">
                    {name}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 200 14"
                      preserveAspectRatio="none"
                      className={`${styles.underline} absolute -bottom-2.5 start-0 h-3 w-full text-secondary`}
                    >
                      <path d="M2 10C50 3 120 1 198 7" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" pathLength={1} />
                    </svg>
                  </span>
                </figcaption>
              </div>
            </Reveal>
          )}
        </div>
      </section>

      {/* Subjects + audiences */}
      <section aria-labelledby="subjects-title" className="border-t border-line bg-surface-2/40 py-14 sm:py-16">
        <div className={`${container} grid gap-10 ${teacher.audiences.length ? "lg:grid-cols-2" : ""}`}>
          <div>
            <Reveal as="h2" id="subjects-title" className="text-2xl font-black text-ink">
              {t.subjectsTitle}
            </Reveal>
            <Stagger as="ul" variant="pop" step={50} max={8} className="mt-6 flex flex-wrap gap-2.5">
              {teacher.subjects.map((s) => (
                <li
                  key={s.text}
                  lang={s.lang}
                  dir={s.dir}
                  className="inline-flex items-center gap-2 rounded-full bg-brand-soft px-4 py-2 font-bold text-brand-strong ring-1 ring-brand/30"
                >
                  <Diamond className="size-3.5 text-brand" />
                  {s.text}
                </li>
              ))}
            </Stagger>
          </div>
          {teacher.audiences.length > 0 && (
            <div>
              <Reveal as="h2" className="text-2xl font-black text-ink">
                {t.audiencesTitle}
              </Reveal>
              <Stagger as="ul" variant="pop" step={50} max={8} className="mt-6 flex flex-wrap gap-2.5">
                {teacher.audiences.map((a) => (
                  <li
                    key={a}
                    className="inline-flex items-center gap-2 rounded-full bg-secondary-soft px-4 py-2 font-bold text-ink ring-1 ring-secondary/30"
                  >
                    <Diamond className="size-3.5 text-secondary" />
                    {t.audiences[a]}
                  </li>
                ))}
              </Stagger>
            </div>
          )}
        </div>
      </section>

      {/* Timeline */}
      {teacher.timeline.length > 0 && (
        <section aria-labelledby="timeline-title" className="py-14 sm:py-20">
          <div className={`${container} max-w-4xl`}>
            <Reveal as="h2" id="timeline-title" className="text-2xl font-black text-ink sm:text-3xl">
              {t.timelineTitle}
            </Reveal>
            <div className="relative mt-8">
              <span
                aria-hidden="true"
                className={`${styles.rail} absolute bottom-6 start-[1.1875rem] top-6 w-0.5 rounded-full bg-linear-to-b from-brand to-secondary`}
              />
              <Stagger as="ol" variant="start" step={110} className="space-y-4">
                {teacher.timeline.map((e, i) => {
                  const Icon = KIND_ICONS[e.kind];
                  const when = years(e);
                  return (
                    <li key={i} className="relative flex gap-4">
                      <span
                        className={`relative z-10 mt-3 flex size-10 shrink-0 items-center justify-center rounded-full bg-surface ring-2 ${
                          e.kind === "award" || e.kind === "certificate" ? "text-ink ring-secondary" : "text-brand-strong ring-brand"
                        }`}
                      >
                        <Icon className="size-5" />
                      </span>
                      <div className="min-w-0 flex-1 rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
                        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                          <span className="font-bold text-brand-strong">{t.timelineKinds[e.kind]}</span>
                          {when && <span className="font-semibold text-ink-3">{when}</span>}
                        </p>
                        <p lang={e.title.lang} dir={e.title.dir} className="mt-1.5 text-lg font-black text-ink">
                          {e.title.text}
                        </p>
                        {e.org && (
                          <p lang={e.org.lang} dir={e.org.dir} className="mt-0.5 text-ink-2">
                            {e.org.text}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </Stagger>
            </div>
          </div>
        </section>
      )}

      {/* Courses taught */}
      {teacher.courses.length > 0 && (
        <section aria-labelledby="courses-title" className="border-t border-line bg-surface-2/40 py-14 sm:py-16">
          <div className={`${container} grid items-end gap-8 lg:grid-cols-[minmax(0,1fr)_12rem]`}>
            <div>
              <Reveal>
                <h2 id="courses-title" className="text-2xl font-black text-ink sm:text-3xl">
                  {t.coursesTitle}
                </h2>
                <p className="mt-2 text-ink-2">{t.coursesLead}</p>
              </Reveal>
              <Stagger as="ul" step={90} className="mt-8 grid gap-4 sm:grid-cols-2">
                {teacher.courses.map((c) => (
                  <li key={c.slug}>
                    <Link
                      href={c.route}
                      className={`group flex h-full items-center gap-4 rounded-card border border-line bg-surface p-4 shadow-card hover:border-brand ${cardLift}`}
                    >
                      <span className="relative flex size-16 shrink-0 items-center justify-center">
                        <Diamond className="absolute inset-0 size-full text-secondary opacity-20" />
                        <Image src={c.badge} alt="" width={250} height={250} sizes="64px" className="relative size-full p-1.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-black leading-snug text-ink">{c.title}</span>
                        <span className="mt-1 block text-sm text-ink-3">
                          {c.partnerLabel} · {c.heldOn}
                        </span>
                      </span>
                      <ArrowForward className="size-5 shrink-0 text-ink-3 transition-colors group-hover:text-brand-strong" />
                    </Link>
                  </li>
                ))}
              </Stagger>
            </div>
            <Bear
              pose="wave"
              locale={locale}
              decorative
              sizes="192px"
              className="mx-auto w-32 sm:w-40 lg:w-48"
            />
          </div>
        </section>
      )}

      {/* Intro video */}
      {teacher.video && (
        <section id="intro-video" aria-labelledby="video-title" className="py-14 sm:py-20">
          <div className={`${container} max-w-4xl`}>
            <Reveal as="h2" id="video-title" className="text-2xl font-black text-ink sm:text-3xl">
              {t.videoTitle}
            </Reveal>
            <Reveal className="mt-6 overflow-hidden rounded-card border border-line bg-ink shadow-lift">
              <VideoPlayer
                src={teacher.video.src}
                hls={hlsFor(teacher.video.src)}
                poster={teacher.video.poster}
                className="aspect-video w-full bg-ink"
              >
                {d.bot.videoUnsupported}
              </VideoPlayer>
            </Reveal>
          </div>
        </section>
      )}

      {/* Social links */}
      {links.length > 0 && (
        <section aria-labelledby="links-title" className="pb-4 pt-2">
          <Reveal className={`${container} flex flex-col items-center gap-4 text-center`}>
            <h2 id="links-title" className="text-lg font-black text-ink">
              {fill(t.linksTitle, { name })}
            </h2>
            <ul className="flex flex-wrap justify-center gap-3">
              {links.map((l) => {
                const Icon = LINK_ICONS[l.key];
                return (
                  <li key={l.key}>
                    <a
                      href={l.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${fill(t.linkAria, { name, network: t.networks[l.key] })} ${d.common.newWindow}`}
                      className="flex size-11 items-center justify-center rounded-full border border-line bg-surface text-ink-2 transition-colors hover:border-brand hover:bg-brand-soft hover:text-brand-strong"
                    >
                      <Icon className="size-5" />
                    </a>
                  </li>
                );
              })}
            </ul>
          </Reveal>
        </section>
      )}

      {/* Closing CTA */}
      <section aria-labelledby="closing-title" className="py-14 sm:py-20">
        <Stagger className={`${container} text-center`} step={90}>
          <DiamondRule />
          <h2 id="closing-title" className="mx-auto mt-5 max-w-2xl text-3xl font-black leading-tight text-ink sm:text-4xl">
            {fill(t.closingTitle, { name })}
          </h2>
          <p className="mx-auto mt-4 max-w-xl leading-8 text-ink-2">{t.closingLead}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href={site.contact.telegram} target="_blank" rel="noopener noreferrer" className={btnPrimary}>
              <Telegram className="size-5" />
              {fill(t.ctaAsk, { name })}
              <span className="sr-only">{d.common.newWindow}</span>
            </a>
            <Link href={localizedRoute(teachersRoute(), locale)} className={btnSecondary}>
              {t.allTeachers}
              <ArrowForward className="size-4" />
            </Link>
          </div>
        </Stagger>

        {others.length > 0 && (
          <div className={`${container} mt-16`}>
            <Reveal as="h2" className="text-xl font-black text-ink">
              {t.otherTeachers}
            </Reveal>
            <Stagger as="ul" step={80} className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {others.map((o, i) => (
                <li key={o.slug}>
                  <TeacherCard teacher={o} locale={locale} index={i} />
                </li>
              ))}
            </Stagger>
          </div>
        )}
      </section>
    </>
  );
}
