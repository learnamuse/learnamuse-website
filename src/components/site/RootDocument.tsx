import type { ReactNode } from "react";
import { Vazirmatn } from "next/font/google";
import type { Viewport } from "next";
import { LOCALE_META, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { LangSwitchOverlay, LANG_SWITCH_BOOT_SCRIPT } from "@/components/i18n";
import { MotionRuntime } from "@/components/motion/MotionRuntime";
import { PageTransition } from "@/components/motion/PageTransition";
import { Header } from "./Header";
import { Footer } from "./Footer";
import "@/app/globals.css";
import "@/app/motion.css";

/** Vazirmatn covers both scripts (its Latin subset reads well for English), so both locales share it. */
const vazirmatn = Vazirmatn({
  variable: "--font-vazirmatn",
  subsets: ["arabic", "latin"],
  display: "swap",
});

export const rootViewport: Viewport = {
  themeColor: "#ffffff",
  colorScheme: "light",
};

/**
 * The whole document for one locale: <html lang dir>, the language-switch boot script, and the
 * site frame (skip link, header, main with route transitions, footer, motion runtime, language
 * switch overlay). Rendered by both root layouts (src/app/(fa)/layout.tsx, src/app/en/layout.tsx)
 * and by src/app/global-not-found.tsx, so the frame is written once.
 */
export function RootDocument({ locale, children }: { locale: Locale; children: ReactNode }) {
  const { lang, dir } = LOCALE_META[locale];
  const t = getDictionary(locale);
  return (
    // data-scroll-behavior: Next turns off the CSS smooth scrolling while it resets scroll on a
    // route change, so the view transition lands on the new page's top instead of gliding there.
    // Inline view-transition-name "root" (the UA default): React only applies its "root not
    // affected" shortcut (0×0 transition overlay) when this is empty, and in Chrome that shortcut
    // blanked the page for the length of the route transition. With it set, the normal capture path runs.
    <html
      lang={lang}
      dir={dir}
      data-scroll-behavior="smooth"
      style={{ viewTransitionName: "root" }}
      className={`${vazirmatn.variable} h-full antialiased`}
    >
      {/* eslint-disable-next-line @next/next/no-head-element -- App Router root document (rendered by the root layouts), not a Pages Router page */}
      <head>
        {/* Must run before first paint (language-switch transition state). */}
        <script dangerouslySetInnerHTML={{ __html: LANG_SWITCH_BOOT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only z-50 rounded-full bg-brand px-5 py-3 font-bold text-brand-ink focus:not-sr-only focus:fixed focus:start-4 focus:top-4 print:hidden"
        >
          {t.common.skipToContent}
        </a>
        <Header locale={locale} />
        <main id="main" tabIndex={-1} className="flex-1 outline-none">
          <PageTransition>{children}</PageTransition>
        </main>
        <Footer locale={locale} />
        <MotionRuntime />
        <LangSwitchOverlay locale={locale} />
      </body>
    </html>
  );
}
