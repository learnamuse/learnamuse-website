import type { CSSProperties } from "react";
import { getSite, teachersRoute, type TeacherView } from "@/lib/content";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { localizedRoute, type Locale } from "@/lib/i18n/config";
import { container, btnPrimary, btnSecondary, eyebrow } from "@/components/ui/styles";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Diamond } from "@/components/ui/Diamond";
import { Globe, Play, Telegram } from "@/components/ui/icons";
import { fill } from "@/components/ui/format";
import { TeacherAvatar } from "./TeacherAvatar";
import styles from "./teachers.module.css";

const ORBITS = [styles.orbitA, styles.orbitB, styles.orbitC];

/**
 * Profile hero. Copy at the inline start; the signature visual at the inline end (first and centred
 * on phones): the portrait in a white ring over a large turning brand diamond, a small blue diamond,
 * a green-to-blue glow and up to three subjects "in orbit". All entrance motion is CSS-only.
 */
export function TeacherHero({ teacher, locale }: { teacher: TeacherView; locale: Locale }) {
  const d = getDictionary(locale);
  const t = d.teachers;
  const site = getSite(locale);
  const chip = "inline-flex items-center gap-1.5 rounded-full border border-line bg-white/85 px-3 py-1.5 text-sm font-semibold text-ink-2";

  return (
    <header className="relative overflow-hidden border-b border-line bg-surface-2/60">
      <div className="motif-lattice absolute inset-0 opacity-20" aria-hidden="true" />
      <div className={`${container} relative py-8 sm:py-12 lg:py-16`}>
        <Breadcrumbs
          className="motion-enter"
          label={d.common.breadcrumbs}
          items={[
            { label: d.common.home, href: localizedRoute("/", locale) },
            { label: d.common.teachers, href: localizedRoute(teachersRoute(), locale) },
            { label: teacher.name },
          ]}
        />

        <div className="mt-8 grid items-center gap-12 lg:mt-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-16">
          {/* Copy */}
          <div className="motion-enter order-2 text-center [--enter-base:120ms] lg:order-1 lg:text-start">
            <p className={eyebrow}>
              <Diamond className="size-3.5 text-brand" />
              <span lang={teacher.role.lang} dir={teacher.role.dir}>
                {teacher.role.text}
              </span>
            </p>
            <h1 className="mt-4 text-4xl font-black leading-tight tracking-tight text-ink sm:text-5xl lg:text-6xl">
              {teacher.salutation && (
                <span className="mb-1 block text-lg font-bold tracking-normal text-ink-3 sm:text-xl">{teacher.salutation}</span>
              )}
              {teacher.name}
            </h1>
            <p className="mt-2 text-sm font-semibold text-ink-3">
              <span lang={teacher.altLang.lang} dir={teacher.altLang.dir}>
                {teacher.altName}
              </span>
            </p>
            <p
              lang={teacher.tagline.lang}
              dir={teacher.tagline.dir}
              className="mx-auto mt-5 max-w-xl text-lg font-bold leading-8 text-brand-strong sm:text-xl sm:leading-9 lg:mx-0"
            >
              {teacher.tagline.text}
            </p>

            {(teacher.languages.length > 0 || teacher.formats.length > 0) && (
              <div className="mt-6 flex flex-wrap justify-center gap-2 lg:justify-start">
                {teacher.languages.length > 0 && (
                  <ul aria-label={t.languagesLabel} className="contents">
                    {teacher.languages.map((l) => (
                      <li key={l} className={chip}>
                        <Globe className="size-4 text-brand-strong" />
                        {t.languages[l]}
                      </li>
                    ))}
                  </ul>
                )}
                {teacher.formats.length > 0 && (
                  <ul aria-label={t.formatsLabel} className="contents">
                    {teacher.formats.map((f) => (
                      <li key={f} className={chip}>
                        <Diamond className="size-3 text-secondary" />
                        {t.formats[f]}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start">
              <a href={site.contact.telegram} target="_blank" rel="noopener noreferrer" className={btnPrimary}>
                <Telegram className="size-5" />
                {fill(t.ctaAsk, { name: teacher.name })}
                <span className="sr-only">{d.common.newWindow}</span>
              </a>
              {teacher.video && (
                <a href="#intro-video" className={btnSecondary}>
                  <Play className="size-4 text-brand-strong" />
                  {t.watchIntro}
                </a>
              )}
            </div>
          </div>

          {/* Signature visual */}
          <div className="order-1 mx-auto lg:order-2 lg:mx-0">
            <div className="relative size-60 sm:size-72 lg:size-[23rem]">
              <div aria-hidden="true" className={`${styles.glow} absolute -inset-8 rounded-full`} />
              <div aria-hidden="true" className={`${styles.turnIn} absolute -inset-[24%]`}>
                <div className={`${styles.scrollSpin} size-full`}>
                  <Diamond className="size-full rotate-12 text-brand opacity-20" />
                </div>
              </div>
              <div aria-hidden="true" className={`${styles.drift} absolute -top-3 end-0 size-12 text-secondary opacity-80 sm:size-14`}>
                <Diamond className="size-full -rotate-12" />
              </div>
              <div aria-hidden="true" className="absolute -bottom-2 start-4 size-6 text-brand opacity-70">
                <Diamond className="size-full rotate-6" />
              </div>

              <div className="motion-pop-in absolute inset-[6%] [--enter-base:160ms]">
                <TeacherAvatar
                  teacher={teacher}
                  alt={fill(t.portraitAlt, { name: teacher.name })}
                  sizes="(min-width: 1024px) 300px, (min-width: 640px) 256px, 216px"
                  preload
                  className="size-full shadow-lift ring-8 ring-white"
                  letterClass="text-8xl sm:text-9xl"
                />
              </div>

              {teacher.subjects.slice(0, 3).map((s, i) => (
                <span
                  key={s.text}
                  aria-hidden="true"
                  className={`${styles.orbitIn} ${ORBITS[i]} absolute z-10 hidden sm:block`}
                  style={{ "--orbit-delay": `${500 + i * 140}ms` } as CSSProperties}
                >
                  <span
                    lang={s.lang}
                    dir={s.dir}
                    className={`${styles.bob} flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white/90 px-3.5 py-2 text-sm font-bold text-ink shadow-card ring-1 ring-line backdrop-blur`}
                    style={{ "--bob-delay": `${-i * 2.1}s` } as CSSProperties}
                  >
                    <Diamond className={`size-3 ${i === 1 ? "text-secondary" : "text-brand"}`} />
                    {s.text}
                  </span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
