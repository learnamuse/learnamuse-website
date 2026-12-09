import Link from "@/components/ui/AppLink";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { LOCALE_META, localizedRoute, otherLocale, type Locale } from "@/lib/i18n/config";
import { container, btnPrimary, btnSecondary } from "@/components/ui/styles";
import { Diamond } from "@/components/ui/Diamond";
import { ArrowForward, ShieldCheck } from "@/components/ui/icons";

/**
 * 404 body. The static export serves one 404.html for every unknown URL (Persian and English),
 * so the page is Persian with a short line in the other language under the actions.
 */
export function NotFoundPage({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  const other = otherLocale(locale);
  const o = getDictionary(other);
  return (
    <section className="relative overflow-hidden">
      <div className="motif-lattice absolute inset-0 opacity-25" aria-hidden="true" />
      <div className={`${container} relative flex flex-col items-center py-20 text-center sm:py-28`}>
        <div className="relative flex size-36 items-center justify-center" aria-hidden="true">
          <Diamond className="absolute inset-0 size-full rotate-12 text-brand opacity-20" />
          <span className="relative text-5xl font-black text-brand-strong">{t.notFound.code}</span>
        </div>
        <h1 className="mt-8 text-3xl font-black text-ink sm:text-4xl">{t.notFound.heading}</h1>
        <p className="mt-4 max-w-md leading-8 text-ink-2">{t.notFound.body}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href={localizedRoute("/", locale)} className={btnPrimary}>
            {t.notFound.goHome}
            <ArrowForward className="size-4" />
          </Link>
          <Link href={localizedRoute("/certificates/", locale)} className={btnSecondary}>
            <ShieldCheck className="size-5 text-brand-strong" />
            {t.common.verifyCertificate}
          </Link>
        </div>
        <p lang={LOCALE_META[other].lang} dir={LOCALE_META[other].dir} className="mt-10 text-sm text-ink-3">
          {o.notFound.heading}.{" "}
          <Link href={localizedRoute("/", other)} className="font-bold text-brand-strong underline underline-offset-4">
            {o.notFound.goHome}
          </Link>
        </p>
      </div>
    </section>
  );
}
