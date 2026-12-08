import { getSite, teachersRoute } from "@/lib/content";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { localizedRoute, type Locale } from "@/lib/i18n/config";

export type NavItem = { label: string; route: string };

/**
 * site.nav plus the routes that are not in the legacy WordPress menu (teachers, right after Home;
 * the certificates hub at the end), with routes localized (content nav routes are unprefixed;
 * English gets /en/...).
 */
export function getNavItems(locale: Locale): NavItem[] {
  const t = getDictionary(locale).common;
  const [home, ...rest] = getSite(locale).nav;
  return [home, { label: t.teachers, route: teachersRoute() }, ...rest, { label: t.certificates, route: "/certificates/" }].map((i) => ({
    label: i.label,
    route: localizedRoute(i.route, locale),
  }));
}
