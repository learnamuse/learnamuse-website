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
  type BotPage,
  type Certificate,
  type Course,
  type Pages,
  type Site,
} from "./schemas";

export { SiteSchema, PagesSchema, CourseSchema, CertificateSchema } from "./schemas";
export type { Site, Pages, Course, Certificate, BotPage } from "./schemas";
export type CertificateWithCourse = Certificate & { courseData: Course; route: string };

function parse<T>(schema: z.ZodType<T>, data: unknown, file: string): T {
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
