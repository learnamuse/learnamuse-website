import type { Metadata } from "next";
import { brandName, getSite } from "./content";
import { LOCALE_META, localizedRoute, type Locale } from "./i18n/config";
import { absoluteUrl, asset, BASE_PATH, SITE_ORIGIN } from "./url";

/**
 * Site-wide Open Graph fields for a locale. Next.js does not deep-merge `openGraph`: a page that
 * sets its own `openGraph` replaces the layout's entirely, so every page must spread this in.
 */
export function ogBase(locale: Locale) {
  return {
    siteName: brandName(locale),
    locale: LOCALE_META[locale].ogLocale as string,
    alternateLocale: LOCALE_META[locale === "fa" ? "en" : "fa"].ogLocale as string,
    type: "website" as const,
  };
}

/**
 * canonical + hreflang alternates for a page. Pass the unprefixed (Persian) route, e.g.
 * "/about-us/"; the English URL is derived with localizedRoute(). Persian is x-default.
 */
export function pageAlternates(route: string, locale: Locale): NonNullable<Metadata["alternates"]> {
  const fa = absoluteUrl(localizedRoute(route, "fa"));
  const en = absoluteUrl(localizedRoute(route, "en"));
  return {
    canonical: locale === "fa" ? fa : en,
    languages: { [LOCALE_META.fa.hreflang]: fa, [LOCALE_META.en.hreflang]: en, "x-default": fa },
  };
}

/** Root-layout metadata for a locale: title template, description, icons, Open Graph defaults. */
export function layoutMetadata(locale: Locale): Metadata {
  const site = getSite(locale);
  const brand = brandName(locale);
  return {
    metadataBase: new URL(`${SITE_ORIGIN}${BASE_PATH}/`),
    title: { default: `${brand} – ${site.tagline}`, template: `%s – ${brand}` },
    description: site.tagline,
    icons: { icon: asset("/images/brand/favicon-256.png"), apple: asset("/images/brand/apple-touch-icon.png") },
    openGraph: ogBase(locale),
  };
}
