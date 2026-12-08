import type { Metadata } from "next";
import { getSite, getTeacherViews, teachersRoute } from "@/lib/content";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { localizedRoute, type Locale } from "@/lib/i18n/config";
import { ogBase, pageAlternates } from "@/lib/seo";
import { absoluteUrl } from "@/lib/url";
import { PageHeader } from "@/components/ui/PageHeader";
import { container, btnPrimary } from "@/components/ui/styles";
import { Reveal, Stagger } from "@/components/motion/Reveal";
import { countLabel } from "@/components/ui/format";
import { Telegram } from "@/components/ui/icons";
import { Bear } from "@/components/bot/Bear";
import { TeacherCard } from "@/components/teachers/TeacherCard";

export function teachersMetadata(locale: Locale): Metadata {
  const t = getDictionary(locale).teachers;
  const site = getSite(locale);
  // While no teacher is published the page is only an "on its way" note: keep it out of search until it has content.
  const empty = getTeacherViews(locale).filter((x) => !x.isDraft).length === 0;
  return {
    title: t.title,
    description: t.description,
    alternates: pageAlternates(teachersRoute(), locale),
    ...(empty ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      ...ogBase(locale),
      url: absoluteUrl(localizedRoute(teachersRoute(), locale)),
      title: `${t.title} – ${site.name}`,
      description: t.description,
    },
  };
}

export function TeachersPage({ locale }: { locale: Locale }) {
  const d = getDictionary(locale);
  const t = d.teachers;
  const site = getSite(locale);
  const teachers = getTeacherViews(locale); // featured first (sorted by the loader)
  const published = teachers.filter((x) => !x.isDraft);
  // The list of teachers for search engines (each item is a teacher's profile page).
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: t.title,
    url: absoluteUrl(localizedRoute(teachersRoute(), locale)),
    mainEntity: {
      "@type": "ItemList",
      itemListElement: published.map((x, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: absoluteUrl(x.route),
        name: x.name,
      })),
    },
  };

  return (
    <>
      {published.length > 0 && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      )}
      <PageHeader eyebrow={t.eyebrow} title={t.title} lead={<p>{t.lead}</p>} />

      {teachers.length > 0 ? (
        <section aria-labelledby="teachers-title" className="py-12 sm:py-16">
          <div className={container}>
            <Reveal className="flex items-end justify-between gap-4 border-b border-line pb-4">
              <h2 id="teachers-title" className="text-2xl font-black text-ink">
                {t.listTitle}
              </h2>
              <span className="text-sm text-ink-3">{countLabel(t.count, teachers.length, locale)}</span>
            </Reveal>
            <Stagger as="ul" step={80} className="mt-8 grid gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
              {teachers.map((teacher, i) => (
                <li key={teacher.slug}>
                  <TeacherCard teacher={teacher} locale={locale} index={i} />
                </li>
              ))}
            </Stagger>
          </div>
        </section>
      ) : (
        <section aria-labelledby="teachers-empty" className="py-14 sm:py-20">
          <div className={`${container} flex max-w-xl flex-col items-center text-center`}>
            <Bear pose="idle" locale={locale} decorative sizes="176px" className="w-36 sm:w-44" />
            <h2 id="teachers-empty" className="mt-8 text-2xl font-black text-ink">
              {t.emptyTitle}
            </h2>
            <p className="mt-3 leading-8 text-ink-2">{t.emptyBody}</p>
            <a href={site.contact.telegram} target="_blank" rel="noopener noreferrer" className={`${btnPrimary} mt-7`}>
              <Telegram className="size-5" />
              {t.askOnTelegram}
              <span className="sr-only">{d.common.newWindow}</span>
            </a>
          </div>
        </section>
      )}
    </>
  );
}
