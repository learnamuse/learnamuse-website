/**
 * Digit and number helpers (pure: safe in client components).
 * Content JSON stores Latin digits ("7 ساعت"); Persian pages show Persian digits, English pages Latin ones.
 */
import type { Locale } from "@/lib/i18n/config";

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

/** Replace Latin digits inside any string with Persian digits. */
export function faDigits(value: string | number): string {
  return String(value).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

const nfFa = new Intl.NumberFormat("fa-IR");
const nfEn = new Intl.NumberFormat("en-US");

/** Format a number with Persian digits and separators, e.g. 21 -> "۲۱". */
export function faNumber(n: number): string {
  return nfFa.format(n);
}

/** A number in the locale's digits: fa "۲۱", en "21". */
export function formatNumber(n: number, locale: Locale): string {
  return locale === "fa" ? nfFa.format(n) : nfEn.format(n);
}

/** Digits inside a string in the locale's script (Persian digits for fa, unchanged for en). */
export function localDigits(value: string | number, locale: Locale): string {
  return locale === "fa" ? faDigits(value) : String(value);
}

/** Fill "{name}" placeholders in a dictionary string. */
export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** A count phrase: picks `one`/`other` (English plural) and fills {n} with locale digits. */
export function countLabel(forms: { one: string; other: string }, n: number, locale: Locale): string {
  return fill(n === 1 ? forms.one : forms.other, { n: formatNumber(n, locale) });
}
