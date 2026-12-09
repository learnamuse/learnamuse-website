import Image from "next/image";
import Link from "@/components/ui/AppLink";
import { brandName, getSite } from "@/lib/content";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { localizedRoute, type Locale } from "@/lib/i18n/config";
import { fill } from "@/components/ui/format";
import { container, btnPrimary } from "@/components/ui/styles";
import { ArrowForward } from "@/components/ui/icons";
import { LanguageToggle } from "@/components/i18n";
import { getNavItems } from "./nav";
import { NavLinks, MobileMenu } from "./NavClient";

export function Header({ locale }: { locale: Locale }) {
  const site = getSite(locale);
  const t = getDictionary(locale);
  const items = getNavItems(locale);
  const contactRoute = localizedRoute("/contact-us/", locale);
  return (
    <header
      data-site-header
      style={{ viewTransitionName: "site-header" }}
      className="sticky top-0 z-40 border-b border-line/80 bg-bg/85 backdrop-blur-md supports-[backdrop-filter]:bg-bg/70 print:hidden">
      <div className={`${container} flex h-16 items-center justify-between gap-4 sm:h-[4.5rem]`}>
        <Link
          href={localizedRoute("/", locale)}
          className="flex shrink-0 items-center rounded-lg"
          aria-label={fill(t.common.homeAria, { name: site.name })}
        >
          {locale === "fa" ? (
            <Image
              src={site.logo.full}
              alt={brandName(locale)}
              width={1573}
              height={655}
              sizes="128px"
              preload
              className="motion-logo h-9 w-auto sm:h-10"
            />
          ) : (
            // The full logo has the Persian wordmark baked in; English composes mark + Latin wordmark.
            <span className="motion-logo flex items-center gap-2 sm:gap-2.5">
              <Image
                src={site.logo.mark}
                alt=""
                width={256}
                height={256}
                sizes="40px"
                preload
                className="size-9 rounded-[0.6rem] sm:size-10"
              />
              <span className="text-[1.45rem] font-extrabold leading-none tracking-tight text-brand sm:text-[1.6rem]">
                {brandName(locale)}
              </span>
            </span>
          )}
        </Link>

        <nav aria-label={t.header.mainNav} className="hidden md:block">
          <NavLinks items={items} />
        </nav>

        <div className="flex items-center gap-2">
          <LanguageToggle locale={locale} variant="header" className="max-sm:hidden" />
          <Link href={contactRoute} className={`${btnPrimary} !py-2.5 max-sm:hidden`}>
            {t.header.cta}
            <ArrowForward className="size-4" />
          </Link>
          <MobileMenu
            items={items}
            locale={locale}
            contactRoute={contactRoute}
            labels={{
              cta: t.header.cta,
              mobileNav: t.header.mobileNav,
              openMenu: t.header.openMenu,
              closeMenu: t.header.closeMenu,
            }}
          />
        </div>
      </div>
    </header>
  );
}
