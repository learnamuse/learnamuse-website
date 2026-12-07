"use client";

import { usePathname } from "next/navigation";
import type { MouseEvent } from "react";
import { hardHref, LOCALE_META, otherLocale, switchLocalePath, unlocalizedRoute, type Locale } from "@/lib/i18n/config";
import { pressable } from "@/components/ui/styles";
import { isPlainClick, prefetchDocument, startLanguageSwitch } from "./engine";
import "./lang-switch.css";

/** Accessible name, in the target language (it contains the visible label, for voice control). */
const SWITCH_TO: Record<Locale, string> = {
  en: "Switch to English",
  fa: "تغییر زبان به فارسی",
};

/** Globe whose meridian turns over on hover (see lang-switch.css). */
function Globe({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`lfx-globe ${className ?? ""}`}
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3.5 9h17M3.5 15h17" />
      <ellipse className="lfx-meridian" cx="12" cy="12" rx="3.8" ry="9" />
    </svg>
  );
}

/**
 * Link to the same page in the other language. A real <a href hreflang lang> (works without JS and
 * with modifier clicks); a plain click plays the language-switch transition, then hard-navigates.
 * `locale` is the CURRENT page's locale; the toggle shows the target language.
 */
export function LanguageToggle({
  locale,
  variant = "header",
  className = "",
}: {
  locale: Locale;
  variant?: "header" | "menu";
  className?: string;
}) {
  const target = otherLocale(locale);
  const meta = LOCALE_META[target];
  const pathname = usePathname() ?? "/";
  // The 404 (global-not-found, pathname "/_not-found") has no twin: go to the other language's home.
  const route = unlocalizedRoute(pathname).startsWith("/_not-found/") ? "/" : pathname;
  const href = hardHref(switchLocalePath(route, target));

  const warm = () => prefetchDocument(href);

  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    const a = e.currentTarget;
    if (!isPlainClick(e) || (a.target && a.target !== "_self")) return;
    const r = a.getBoundingClientRect();
    const centre = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    // Header pill: the diamond opens around the pill. Menu row: from the finger (keyboard: centre).
    const origin = variant === "menu" && e.detail > 0 ? { x: e.clientX, y: e.clientY } : centre;
    if (startLanguageSwitch({ to: target, href: a.href, origin })) e.preventDefault();
  };

  const common = {
    href,
    hrefLang: meta.hreflang,
    lang: meta.lang,
    "aria-label": SWITCH_TO[target],
    "data-lfx-toggle": variant,
    onClick,
    onPointerEnter: warm,
    onFocus: warm,
    onPointerDown: warm,
    onTouchStart: warm,
  } as const;

  if (variant === "menu") {
    return (
      <a
        {...common}
        className={`lfx-toggle flex w-full items-center justify-between gap-3 rounded-full border border-line bg-surface px-5 py-3.5 font-bold text-ink transition-[background-color,border-color,scale] duration-200 hover:border-brand hover:bg-brand-soft motion-safe:active:scale-[0.98] ${className}`}
      >
        <span className="flex items-center gap-3">
          <Globe className="size-5 text-brand-strong" />
          {meta.label}
        </span>
        <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-extrabold leading-none text-brand-strong">
          {meta.short}
        </span>
      </a>
    );
  }

  return (
    <a
      {...common}
      className={`lfx-toggle inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-surface ps-3 pe-3.5 text-sm font-extrabold leading-none text-ink hover:border-brand hover:bg-brand-soft hover:text-brand-strong ${pressable} ${className}`}
    >
      <Globe className="size-[1.125rem]" />
      {/* Slot: the label ticks over on hover (second copy is decorative). */}
      <span className="lfx-slot">
        <span>{meta.short}</span>
        <span aria-hidden="true">{meta.short}</span>
      </span>
    </a>
  );
}
