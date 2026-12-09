import Image from "next/image";
import Link from "@/components/ui/AppLink";
import { brandAlt, getSite } from "@/lib/content";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { localizedRoute, type Locale } from "@/lib/i18n/config";
import { asset } from "@/lib/url";
import { fill } from "@/components/ui/format";
import { container, pressable } from "@/components/ui/styles";
import { Diamond } from "@/components/ui/Diamond";
import { Telegram, ArrowForward, ShieldCheck } from "@/components/ui/icons";
import { BaleIcon } from "@/components/contact/BaleIcon";
import { getNavItems } from "./nav";

export function Footer({ locale }: { locale: Locale }) {
  const site = getSite(locale);
  const t = getDictionary(locale);
  const alt = brandAlt(locale);
  const items = getNavItems(locale);
  return (
    <footer className="mt-auto border-t border-line bg-surface-2 print:hidden">
      {/* CTA strip */}
      <div className={`${container} pt-12 sm:pt-16`}>
        <div className="relative overflow-hidden rounded-card bg-brand-soft px-6 py-8 ring-1 ring-brand/25 sm:px-10 sm:py-10">
          {/* The old site's organic CTA blobs (white PNG shapes), used as a mask and tinted brand green. */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-brand opacity-[0.16]"
            style={{
              maskImage: `url(${asset("/images/2025/01/CTA-Shapes.png")})`,
              WebkitMaskImage: `url(${asset("/images/2025/01/CTA-Shapes.png")})`,
              maskSize: "100% 100%",
              WebkitMaskSize: "100% 100%",
            }}
          />
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <p className="max-w-xl text-lg font-bold leading-9 text-ink sm:text-xl">{site.footer.cta}</p>
            <div className="flex flex-wrap gap-3">
              <a
                href={site.contact.telegram}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-2 rounded-full bg-brand px-5 py-3 font-bold text-brand-ink hover:bg-brand-strong hover:text-white hover:shadow-lift-brand ${pressable}`}
              >
                <Telegram className="size-5" />
                {t.common.messageOnTelegram}
                <span className="sr-only">{t.common.newWindow}</span>
              </a>
              <Link
                href={localizedRoute("/contact-us/", locale)}
                className={`inline-flex items-center gap-2 rounded-full border border-brand/40 bg-white px-5 py-3 font-bold text-ink hover:border-brand hover:text-brand-strong ${pressable}`}
              >
                {t.footer.contactWays}
                <ArrowForward className="size-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className={`${container} grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]`}>
        <div>
          <Link
            href={localizedRoute("/", locale)}
            className="inline-flex items-center gap-3 rounded-lg"
            aria-label={fill(t.common.homeAria, { name: site.name })}
          >
            <Image src={site.logo.mark} alt="" width={256} height={256} sizes="44px" className="size-11 rounded-xl" />
            <span className="flex items-baseline gap-2 text-xl font-black text-ink">
              {site.name}
              <span className="text-sm font-semibold text-ink-3" lang={alt.lang} dir={alt.dir}>
                {alt.text}
              </span>
            </span>
          </Link>
          <p className="mt-4 max-w-xs leading-8 text-ink-2">{site.tagline}</p>
        </div>

        <nav aria-label={t.footer.footerNav}>
          <h2 className="mb-4 text-sm font-bold text-ink">{t.footer.pages}</h2>
          <ul className="space-y-3">
            {items.map((i) => (
              <li key={i.route}>
                <Link href={i.route} className="text-ink-2 transition-colors duration-200 hover:text-brand-strong">
                  {i.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h2 className="mb-4 text-sm font-bold text-ink">{t.footer.contactWays}</h2>
          <ul className="space-y-3">
            <li>
              <a
                href={site.contact.telegram}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-ink-2 hover:text-brand-strong"
              >
                <Telegram className="size-4 shrink-0 text-brand-strong" />
                <span dir="ltr">{site.contact.telegramHandle}</span>
              </a>
            </li>
            <li>
              <a
                href={site.contact.bale}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-ink-2 hover:text-brand-strong"
              >
                <BaleIcon className="size-4 shrink-0 text-brand-strong" />
                <span>{t.footer.botOnBale}</span>
                <span className="text-xs text-ink-3">{t.footer.membersOnly}</span>
              </a>
            </li>
          </ul>
          {site.social.length > 0 && (
            <ul className="mt-5 flex gap-2" aria-label={t.footer.social}>
              {site.social.map((s) => (
                <li key={s.href}>
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex size-10 items-center justify-center rounded-full border border-line bg-surface text-ink-2 hover:border-brand hover:text-brand-strong ${pressable}`}
                  >
                    {/telegram/i.test(s.label) ? (
                      <Telegram className="size-5" />
                    ) : /bale/i.test(s.label) ? (
                      <BaleIcon className="size-5" />
                    ) : (
                      <Diamond className="size-4" />
                    )}
                    <span className="sr-only">{s.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h2 className="mb-4 text-sm font-bold text-ink">{t.common.certificates}</h2>
          <p className="leading-7 text-ink-2">{t.footer.certificatesBlurb}</p>
          <Link
            href={localizedRoute("/certificates/", locale)}
            className="mt-3 inline-flex items-center gap-2 font-bold text-brand-strong hover:underline underline-offset-4"
          >
            <ShieldCheck className="size-5" />
            {t.common.verifyCertificate}
          </Link>
        </div>
      </div>

      <div className="border-t border-line bg-white/60">
        <div className={`${container} flex flex-col items-center justify-between gap-2 py-6 text-sm text-ink-3 sm:flex-row`}>
          <p>{site.footer.copyright}</p>
          <p className="flex items-center gap-2">
            <Diamond className="size-3 text-brand" />
            <span lang="en" dir="ltr">
              {site.url.replace(/^https?:\/\//, "")}
            </span>
          </p>
        </div>
      </div>
    </footer>
  );
}
