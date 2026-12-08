import type { MetadataRoute } from "next";
import { courseRoute, getCertificates, getCourses, getTeachers, teacherHasEnglish, teacherRoute, teachersRoute } from "@/lib/content";
import { LOCALE_META, LOCALES, localizedRoute } from "@/lib/i18n/config";
import { absoluteUrl } from "@/lib/url";

export const dynamic = "force-static";

/** `faOnly`: no English page worth indexing (a teacher without English text): Persian URL only, no en alternate. */
type Entry = Omit<MetadataRoute.Sitemap[number], "url" | "alternates"> & { route: string; faOnly?: boolean };

/**
 * /sitemap.xml — every exported route in both locales (Persian unprefixed, English under /en/),
 * absolute, with trailing slashes. Each URL lists its hreflang alternates (xhtml:link).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const certificates = getCertificates();
  const courses = getCourses();
  // getTeachers() includes drafts in `next dev` / TEACHERS_DRAFTS=1: the sitemap never lists drafts.
  const teachers = getTeachers().filter((t) => t.published);
  const latest = (dates: string[]) => dates.sort().at(-1);

  const entries: Entry[] = [
    { route: "/", changeFrequency: "monthly", priority: 1 },
    { route: "/bale-bot/", changeFrequency: "monthly", priority: 0.8 },
    { route: "/about-us/", changeFrequency: "yearly", priority: 0.7 },
    { route: "/contact-us/", changeFrequency: "yearly", priority: 0.7 },
    {
      route: "/certificates/",
      lastModified: latest(certificates.map((c) => c.issuedOn)),
      changeFrequency: "monthly",
      priority: 0.6,
    },
    ...courses.map((course) => ({
      route: courseRoute(course.slug),
      lastModified: latest(certificates.filter((c) => c.course === course.slug).map((c) => c.issuedOn)) ?? course.heldOn,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...certificates.map((c) => ({
      route: c.route,
      lastModified: c.issuedOn,
      changeFrequency: "yearly" as const,
      priority: 0.4,
    })),
    // The index is listed once it has a published teacher (it is noindex while empty).
    ...(teachers.length
      ? [{ route: teachersRoute(), lastModified: latest(teachers.map((t) => t.updatedOn)), changeFrequency: "weekly" as const, priority: 0.7 }]
      : []),
    ...teachers.map((t) => ({
      route: teacherRoute(t.slug),
      lastModified: t.updatedOn,
      changeFrequency: "monthly" as const,
      priority: 0.7,
      faOnly: !teacherHasEnglish(t),
    })),
  ];

  return LOCALES.flatMap((locale) =>
    entries
      .filter((e) => !(e.faOnly && locale === "en"))
      .map(({ route, faOnly, ...rest }) => ({
        ...rest,
        url: absoluteUrl(localizedRoute(route, locale)),
        alternates: {
          languages: {
            [LOCALE_META.fa.hreflang]: absoluteUrl(localizedRoute(route, "fa")),
            ...(faOnly ? {} : { [LOCALE_META.en.hreflang]: absoluteUrl(localizedRoute(route, "en")) }),
            "x-default": absoluteUrl(localizedRoute(route, "fa")),
          },
        },
      })),
  );
}
