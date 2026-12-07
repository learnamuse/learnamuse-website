import { getSite } from "@/lib/content";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { localizedRoute, type Locale } from "@/lib/i18n/config";

export type NavItem = { label: string; route: string };

/**
 * site.nav plus the certificates hub (which is not in the legacy WordPress menu), with routes
 * localized (content nav routes are unprefixed; English gets /en/...).
 */
export function getNavItems(locale: Locale): NavItem[] {
  return [...getSite(locale).nav, { label: getDictionary(locale).common.certificates, route: "/certificates/" }].map((i) => ({
    label: i.label,
    route: localizedRoute(i.route, locale),
  }));
}
