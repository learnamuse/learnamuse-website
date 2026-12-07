/**
 * Locale contract shared by routing, content, SEO and the language-switch animation.
 * Pure (no "server-only"): safe in client components and build scripts.
 *
 * Persian is the default locale and keeps every existing URL unprefixed (/, /about-us/,
 * /certificates/aitoolbox/<slug>/ …). English mirrors each route under /en/.
 * The two locales use separate root layouts (src/app/(fa)/layout.tsx, src/app/en/layout.tsx),
 * so moving between them is always a full page load.
 */
import { BASE_PATH } from "@/lib/url";

export const LOCALES = ["fa", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "fa";

export const LOCALE_META = {
  fa: { lang: "fa", dir: "rtl", label: "فارسی", short: "فا", ogLocale: "fa_IR", hreflang: "fa-IR" },
  en: { lang: "en", dir: "ltr", label: "English", short: "EN", ogLocale: "en_US", hreflang: "en" },
} as const satisfies Record<Locale, { lang: string; dir: "rtl" | "ltr"; label: string; short: string; ogLocale: string; hreflang: string }>;

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

/** Locale of an app pathname (as returned by usePathname(), i.e. without the base path). */
export function localeFromPathname(pathname: string): Locale {
  return pathname === "/en" || pathname.startsWith("/en/") ? "en" : DEFAULT_LOCALE;
}

/** Strip the locale prefix: "/en/about-us/" → "/about-us/", "/about-us/" → "/about-us/". */
export function unlocalizedRoute(pathname: string): string {
  const p = pathname.endsWith("/") ? pathname : `${pathname}/`;
  return p === "/en/" ? "/" : p.startsWith("/en/") ? p.slice(3) : p;
}

/** Route in a given locale: localizedRoute("/about-us/", "en") → "/en/about-us/". Pass unprefixed routes. */
export function localizedRoute(route: string, locale: Locale): string {
  const r = unlocalizedRoute(route);
  return locale === "en" ? (r === "/" ? "/en/" : `/en${r}`) : r;
}

/** The same page in the other locale, as an app route (no base path). */
export function switchLocalePath(pathname: string, target: Locale): string {
  return localizedRoute(unlocalizedRoute(pathname), target);
}

/** Full href for a hard navigation (window.location), including the base path. */
export function hardHref(route: string): string {
  return `${BASE_PATH}${route}`;
}

export function otherLocale(locale: Locale): Locale {
  return locale === "fa" ? "en" : "fa";
}
