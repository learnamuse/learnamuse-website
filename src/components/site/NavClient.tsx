"use client";

import Link from "@/components/ui/AppLink";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef } from "react";
import { Close, Menu, ArrowForward } from "@/components/ui/icons";
import { Diamond } from "@/components/ui/Diamond";
import { LanguageToggle } from "@/components/i18n";
import type { Locale } from "@/lib/i18n/config";
import type { NavItem } from "./nav";

export type MobileMenuLabels = { cta: string; mobileNav: string; openMenu: string; closeMenu: string };

/** Home ("/" or "/en/") matches only itself; other items also match their sub-pages. */
function isActive(pathname: string, route: string) {
  const p = pathname.endsWith("/") ? pathname : `${pathname}/`;
  return route === "/" || route === "/en/" ? p === route : p.startsWith(route);
}

export function NavLinks({ items }: { items: NavItem[] }) {
  const pathname = usePathname() ?? "/";
  return (
    <ul className="flex items-center gap-1">
      {items.map((item) => {
        const active = isActive(pathname, item.route);
        return (
          <li key={item.route}>
            <Link
              href={item.route}
              aria-current={active ? "page" : undefined}
              className={`nav-link relative block rounded-full px-3.5 py-2 text-[0.95rem] font-semibold transition-colors duration-200 ${
                active ? "bg-brand-soft text-brand-strong" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
              }`}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function MobileMenu({
  items,
  locale,
  contactRoute,
  labels,
}: {
  items: NavItem[];
  locale: Locale;
  contactRoute: string;
  labels: MobileMenuLabels;
}) {
  const pathname = usePathname() ?? "/";
  const panelId = useId();
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const summaryRef = useRef<HTMLElement>(null);

  // A native <details> toggles without JavaScript, so the menu works the moment the page shows,
  // even while the app's scripts are still downloading on a slow mobile connection. Once
  // hydrated, this adds: Escape to close, tap outside to close, focus into the panel on open.
  const close = (refocus = false) => {
    const d = detailsRef.current;
    if (!d?.open) return;
    d.open = false;
    if (refocus) summaryRef.current?.focus();
  };

  useEffect(() => {
    const d = detailsRef.current;
    if (!d) return;
    const onToggle = () => {
      if (d.open) d.querySelector<HTMLElement>(".mobile-panel a")?.focus({ preventScroll: true });
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && d.open) close(true);
    };
    const onPointer = (e: PointerEvent) => {
      if (d.open && !d.contains(e.target as Node)) close();
    };
    d.addEventListener("toggle", onToggle);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      d.removeEventListener("toggle", onToggle);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, []);

  // Client-side navigation (and the language switch) closes the menu.
  useEffect(() => close(), [pathname]);

  return (
    <details ref={detailsRef} className="mobile-menu group md:hidden">
      <summary
        ref={summaryRef}
        aria-controls={panelId}
        className="inline-flex size-11 cursor-pointer list-none items-center justify-center rounded-full border border-line bg-surface text-ink transition-[background-color,scale] duration-200 hover:bg-surface-2 motion-safe:active:scale-95 [&::-webkit-details-marker]:hidden"
      >
        <span className="inline-flex group-open:hidden">
          <Menu className="size-5" />
        </span>
        <span className="icon-swap hidden group-open:inline-flex">
          <Close className="size-5" />
        </span>
        <span className="sr-only group-open:hidden">{labels.openMenu}</span>
        <span className="sr-only hidden group-open:inline">{labels.closeMenu}</span>
      </summary>

      <div
        id={panelId}
        className="mobile-panel absolute inset-x-0 top-full border-b border-line bg-bg shadow-card"
      >
        <nav aria-label={labels.mobileNav} className="mx-auto max-w-6xl px-4 pb-6 pt-3">
          <ul className="divide-y divide-line">
            {items.map((item) => {
              const active = isActive(pathname, item.route);
              return (
                <li key={item.route}>
                  <Link
                    href={item.route}
                    aria-current={active ? "page" : undefined}
                    onClick={() => close()}
                    className={`flex items-center justify-between py-4 text-lg font-bold ${
                      active ? "text-brand-strong" : "text-ink"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Diamond className={`size-3.5 ${active ? "text-brand" : "text-line"}`} />
                      {item.label}
                    </span>
                    <ArrowForward className="size-4 text-ink-3" />
                  </Link>
                </li>
              );
            })}
          </ul>
          <LanguageToggle locale={locale} variant="menu" className="mt-4" />
          <Link
            href={contactRoute}
            onClick={() => close()}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-brand px-5 py-3.5 font-bold text-brand-ink transition-[background-color,color,scale] duration-200 hover:bg-brand-strong hover:text-white motion-safe:active:scale-[0.98]"
          >
            {labels.cta}
            <ArrowForward className="size-4" />
          </Link>
        </nav>
      </div>
    </details>
  );
}
