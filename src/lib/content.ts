/**
 * Typed, validated content layer. All site content lives in /content/*.json and is
 * validated with zod at build time — a malformed certificate fails the build instead
 * of shipping a broken page.
 *
 * Server-only: import from Server Components / generateStaticParams / generateMetadata.
 *
 * Locales: Persian copy lives in content/*.json, English in content/en/*.json (same shapes, same
 * schemas; content/en/courses.json adds English course fields and salutations). Use the
 * locale-aware getters (getSite, getPages, getBot, getCourseView, getCertificateViews…); the
 * plain `site` / `pages` / `bot` exports are the Persian copy.
 */
import "server-only";
import { z } from "zod";
import siteJson from "../../content/site.json";
import pagesJson from "../../content/pages.json";
import certificatesJson from "../../content/certificates.json";
import botJson from "../../content/bot.json";
import siteEnJson from "../../content/en/site.json";
import pagesEnJson from "../../content/en/pages.json";
import botEnJson from "../../content/en/bot.json";
import coursesEnJson from "../../content/en/courses.json";
import teachersJson from "../../content/teachers.json";
import type { Locale } from "./i18n/config";
import { localizedRoute } from "./i18n/config";
import { faDigits } from "@/components/ui/format";
import {
  BotPageSchema,
  CertificatesFileSchema,
  CoursesEnSchema,
  certificateRoute,
  courseRoute,
  PagesSchema,
  SiteSchema,
  TeachersFileSchema,
  teacherRoute,
  teachersRoute,
  type BotPage,
  type Teacher,
  type Certificate,
  type Course,
  type Pages,
  type Site,
} from "./schemas";

export { SiteSchema, PagesSchema, CourseSchema, CertificateSchema } from "./schemas";
export type { Site, Pages, Course, Certificate, BotPage, Teacher } from "./schemas";
export type CertificateWithCourse = Certificate & { courseData: Course; route: string };

function parse<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>, data: unknown, file: string): T {
  const r = schema.safeParse(data);
  if (!r.success) {
    throw new Error(`Invalid content in ${file}:\n${r.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n")}`);
  }
  return r.data;
}

export const site: Site = parse(SiteSchema, siteJson, "content/site.json");
export const pages: Pages = parse(PagesSchema, pagesJson, "content/pages.json");
/** Copy for /bale-bot/ (content/bot.json). */
export const bot: BotPage = parse(BotPageSchema, botJson, "content/bot.json");
const certFile = parse(CertificatesFileSchema, certificatesJson, "content/certificates.json");

export { certificateRoute, courseRoute };

export function getCourses(): Course[] {
  return certFile.courses;
}

export function getCourse(slug: string): Course | undefined {
  return certFile.courses.find((c) => c.slug === slug);
}

export function getCertificates(course?: string): CertificateWithCourse[] {
  return certFile.certificates
    .filter((c) => !course || c.course === course)
    .map((c) => ({ ...c, courseData: getCourse(c.course)!, route: certificateRoute(c.course, c.slug) }));
}

export function getCertificate(course: string, slug: string): CertificateWithCourse | undefined {
  return getCertificates(course).find((c) => c.slug === slug);
}

/* ------------------------------------------------------------------ locales */

const siteEn: Site = parse(SiteSchema, siteEnJson, "content/en/site.json");
const pagesEn: Pages = parse(PagesSchema, pagesEnJson, "content/en/pages.json");
const botEn: BotPage = parse(BotPageSchema, botEnJson, "content/en/bot.json");
const coursesEn = parse(CoursesEnSchema, coursesEnJson, "content/en/courses.json");

export function getSite(locale: Locale): Site {
  return locale === "en" ? siteEn : site;
}
export function getPages(locale: Locale): Pages {
  return locale === "en" ? pagesEn : pages;
}
export function getBot(locale: Locale): BotPage {
  return locale === "en" ? botEn : bot;
}

/** The brand as shown in titles and alt text: "لرناموز | Learnamuse" in Persian, "Learnamuse" in English. */
export function brandName(locale: Locale): string {
  return locale === "en" ? siteEn.name : `${site.name} | ${site.nameEn}`;
}

/** The brand in the other locale's script, with its lang/dir (bilingual eyebrows). */
export function brandAlt(locale: Locale): { text: string; lang: string; dir: "rtl" | "ltr" } {
  return locale === "en" ? { text: site.name, lang: "fa", dir: "rtl" } : { text: site.nameEn, lang: "en", dir: "ltr" };
}

const enDate = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });
/** "2025-03-08" → "March 8, 2025". */
export function formatIsoDateEn(iso: string): string {
  return enDate.format(new Date(`${iso}T00:00:00Z`));
}

/** A course with every display field in one locale (Persian output identical to the original pages). */
export type CourseView = {
  slug: string;
  /** Full title in the page language. */
  title: string;
  /** Short English name ("AI Toolbox"), used as an eyebrow and in breadcrumbs in both locales. */
  titleEn: string;
  partner: string;
  partnerLabel: string;
  heldOn: string;
  heldOnIso: string;
  duration: string;
  badge: string;
  tools: Course["tools"];
  /** Localized route (/certificates/x/ or /en/certificates/x/). */
  route: string;
};

export type CertificateView = {
  slug: string;
  course: string;
  /** Name in the page language, and in the other language (with its lang/dir). */
  name: string;
  altName: string;
  altLang: { lang: string; dir: "rtl" | "ltr" };
  salutation: string | null;
  issuedOn: string;
  issuedOnIso: string;
  photo: string | null;
  /** Localized route of this certificate page. */
  route: string;
  courseData: CourseView;
};

export function getCourseView(slug: string, locale: Locale): CourseView | undefined {
  const c = getCourse(slug);
  if (!c) return undefined;
  const base = { slug: c.slug, titleEn: c.titleEn, heldOnIso: c.heldOn, badge: c.badge, tools: c.tools, route: localizedRoute(courseRoute(c.slug), locale) };
  if (locale === "fa") {
    return {
      ...base,
      title: c.titleFa,
      partner: c.partner,
      partnerLabel: c.partnerLabel,
      heldOn: faDigits(c.heldOnFa),
      duration: faDigits(c.durationFa),
    };
  }
  const en = coursesEn.courses[c.slug];
  return {
    ...base,
    title: en?.title ?? c.titleEn,
    partner: en?.partner ?? c.partner,
    partnerLabel: en?.partnerLabel ?? c.partnerLabel,
    heldOn: formatIsoDateEn(c.heldOn),
    duration: `${c.durationHours} ${c.durationHours === 1 ? "hour" : "hours"}`,
  };
}

export function getCourseViews(locale: Locale): CourseView[] {
  return getCourses().map((c) => getCourseView(c.slug, locale)!);
}

function toView(c: CertificateWithCourse, locale: Locale): CertificateView {
  const fa = locale === "fa";
  return {
    slug: c.slug,
    course: c.course,
    name: fa ? c.nameFa : c.nameEn,
    altName: fa ? c.nameEn : c.nameFa,
    altLang: fa ? { lang: "en", dir: "ltr" } : { lang: "fa", dir: "rtl" },
    salutation: fa ? c.salutation : c.salutation ? (coursesEn.salutations[c.salutation] ?? null) : null,
    issuedOn: fa ? faDigits(c.issuedOnFa) : formatIsoDateEn(c.issuedOn),
    issuedOnIso: c.issuedOn,
    photo: c.photo,
    route: localizedRoute(c.route, locale),
    courseData: getCourseView(c.course, locale)!,
  };
}

export function getCertificateViews(locale: Locale, course?: string): CertificateView[] {
  return getCertificates(course).map((c) => toView(c, locale));
}

export function getCertificateView(locale: Locale, course: string, slug: string): CertificateView | undefined {
  const c = getCertificate(course, slug);
  return c && toView(c, locale);
}

/* ------------------------------------------------------------------ teachers */

const teachersFile = parse(TeachersFileSchema, teachersJson, "content/teachers.json");

export { teacherRoute, teachersRoute };

/**
 * Drafts (published: false) are shown in `next dev` and when TEACHERS_DRAFTS=1, never in a normal
 * production build. Draft pages carry `isDraft` so the page can show a banner and set noindex.
 */
export const SHOW_TEACHER_DRAFTS = process.env.NODE_ENV === "development" || process.env.TEACHERS_DRAFTS === "1";

/** The admin's switch for the whole teachers section (content/teachers.json `visible`, set from the bot). */
export const TEACHERS_VISIBLE = teachersFile.visible;

/** Raw teachers that get pages in this build, sorted featured first, then `order`, then English name.
 *  None while the section is hidden: no pages, cards or "taught by" blocks. */
export function getTeachers(): Teacher[] {
  if (!TEACHERS_VISIBLE) return [];
  return teachersFile.teachers
    .filter((t) => t.published || SHOW_TEACHER_DRAFTS)
    .sort((a, b) => Number(b.featured) - Number(a.featured) || a.order - b.order || a.name.en.localeCompare(b.name.en));
}

/** A display string with the language it is actually in (English falls back to Persian). */
export type LocalizedText = { text: string; lang: "fa" | "en"; dir: "rtl" | "ltr" };

function pick(v: { fa: string; en?: string }, locale: Locale): LocalizedText {
  if (locale === "en" && v.en) return { text: v.en, lang: "en", dir: "ltr" };
  return { text: v.fa, lang: "fa", dir: "rtl" };
}

export type TeacherView = {
  slug: string;
  isDraft: boolean;
  /** Has its own English tagline and bio; otherwise the /en/ page only repeats the Persian text (kept out of search). */
  hasEnglish: boolean;
  featured: boolean;
  /** Name in the page language, and in the other script (with its lang/dir). */
  name: string;
  altName: string;
  altLang: { lang: string; dir: "rtl" | "ltr" };
  salutation: string | null;
  role: LocalizedText;
  tagline: LocalizedText;
  /** Bio split into paragraphs. */
  bio: { paragraphs: string[]; lang: "fa" | "en"; dir: "rtl" | "ltr" };
  philosophy: LocalizedText | null;
  photo: string | null;
  subjects: LocalizedText[];
  audiences: Teacher["audiences"];
  formats: Teacher["formats"];
  languages: Teacher["languages"];
  /** Whole years since teachingSince (build year), or null. */
  yearsExperience: number | null;
  timeline: {
    kind: Teacher["timeline"][number]["kind"];
    title: LocalizedText;
    org: LocalizedText | null;
    year: number | null;
    until: number | "present" | null;
  }[];
  /** Courses taught, as course views (unknown slugs are rejected by validation). */
  courses: CourseView[];
  stats: Teacher["stats"];
  video: Teacher["video"] | null;
  links: Teacher["links"];
  updatedOn: string;
  /** Localized route of this profile. */
  route: string;
};

/** A teacher's English page is indexed only when it has its own English tagline and bio. */
export function teacherHasEnglish(t: Pick<Teacher, "bio" | "tagline">): boolean {
  return Boolean(t.bio.en && t.tagline.en);
}

function toTeacherView(t: Teacher, locale: Locale): TeacherView {
  const fa = locale === "fa";
  const bio = pick(t.bio, locale);
  return {
    slug: t.slug,
    isDraft: !t.published,
    hasEnglish: teacherHasEnglish(t),
    featured: t.featured,
    name: fa ? t.name.fa : t.name.en,
    altName: fa ? t.name.en : t.name.fa,
    altLang: fa ? { lang: "en", dir: "ltr" } : { lang: "fa", dir: "rtl" },
    salutation: fa ? t.salutation : t.salutation ? (coursesEn.salutations[t.salutation] ?? null) : null,
    role: pick(t.role, locale),
    tagline: pick(t.tagline, locale),
    bio: { paragraphs: bio.text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean), lang: bio.lang, dir: bio.dir },
    philosophy: t.philosophy ? pick(t.philosophy, locale) : null,
    photo: t.photo,
    subjects: t.subjects.map((s) => pick(s, locale)),
    audiences: t.audiences,
    formats: t.formats,
    languages: t.languages,
    yearsExperience: t.teachingSince ? Math.max(0, new Date().getUTCFullYear() - t.teachingSince) : null,
    timeline: t.timeline.map((e) => ({
      kind: e.kind,
      title: pick(e.title, locale),
      org: e.org ? pick(e.org, locale) : null,
      year: e.year ?? null,
      until: e.until ?? null,
    })),
    courses: t.courses.map((c) => getCourseView(c, locale)).filter((c): c is CourseView => !!c),
    stats: t.stats,
    video: t.video ?? null,
    links: t.links,
    updatedOn: t.updatedOn,
    route: localizedRoute(teacherRoute(t.slug), locale),
  };
}

export function getTeacherViews(locale: Locale): TeacherView[] {
  return getTeachers().map((t) => toTeacherView(t, locale));
}

export function getTeacherView(locale: Locale, slug: string): TeacherView | undefined {
  const t = getTeachers().find((x) => x.slug === slug);
  return t && toTeacherView(t, locale);
}

/** Teachers who teach a course (for a "taught by" strip on course pages). */
export function getTeacherViewsForCourse(locale: Locale, course: string): TeacherView[] {
  return getTeachers()
    .filter((t) => t.courses.includes(course))
    .map((t) => toTeacherView(t, locale));
}
