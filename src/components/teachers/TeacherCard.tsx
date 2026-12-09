import Link from "@/components/ui/AppLink";
import type { TeacherView } from "@/lib/content";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { Diamond } from "@/components/ui/Diamond";
import { ArrowForward } from "@/components/ui/icons";
import { cardLift } from "@/components/ui/styles";
import { countLabel, formatNumber } from "@/components/ui/format";
import { TeacherAvatar } from "./TeacherAvatar";
import styles from "./teachers.module.css";

/** The one-line stat in a card footer: years of experience, else the first recorded stat. */
export function headlineStat(teacher: TeacherView, locale: Locale): string | null {
  const t = getDictionary(locale).teachers;
  if (teacher.yearsExperience) return countLabel(t.yearsShort, teacher.yearsExperience, locale);
  const s = teacher.stats[0];
  return s ? `${formatNumber(s.value, locale)} ${t.stats[s.key]}` : null;
}

/**
 * A whole-card link to a teacher profile. Hover / keyboard focus: the card lifts, the corner
 * diamond turns, the diamond behind the portrait swells on a spring and the arrow nudges forward.
 * Every third card carries the blue accent bar so a grid reads as a rhythm, not a wall.
 */
export function TeacherCard({
  teacher,
  locale,
  index = 0,
  headingLevel = "h3",
}: {
  teacher: TeacherView;
  locale: Locale;
  index?: number;
  headingLevel?: "h2" | "h3";
}) {
  const t = getDictionary(locale).teachers;
  const H = headingLevel;
  const blue = index % 3 === 2;
  const stat = headlineStat(teacher, locale);

  return (
    <Link
      href={teacher.route}
      className={`${styles.card} group relative flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface shadow-card hover:border-brand focus-visible:border-brand ${cardLift}`}
    >
      <span aria-hidden="true" className={`h-1.5 w-full ${blue ? "bg-secondary" : "bg-brand"}`} />
      <span aria-hidden="true" className={`${styles.cornerDiamond} pointer-events-none absolute -end-6 top-0 text-brand opacity-[0.12]`}>
        <Diamond className="size-24" />
      </span>

      <div className="relative flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            <span aria-hidden="true" className={`${styles.cardDiamond} absolute -inset-6 ${blue ? "text-secondary" : "text-brand"} opacity-40`}>
              <Diamond className="size-full rotate-12" />
            </span>
            <TeacherAvatar
              teacher={teacher}
              alt=""
              sizes="80px"
              className="size-20 ring-4 ring-white shadow-card"
              letterClass="text-3xl"
            />
          </div>
          <div className="min-w-0">
            {teacher.isDraft && (
              <span className="mb-1 inline-block rounded-full border border-secondary bg-secondary-soft px-2 py-0.5 text-xs font-bold text-ink">
                {t.draftBadge}
              </span>
            )}
            <H className="text-lg font-black leading-snug text-ink">
              {teacher.salutation && <span className="me-1 text-sm font-semibold text-ink-3">{teacher.salutation}</span>}
              {teacher.name}
            </H>
            <p lang={teacher.role.lang} dir={teacher.role.dir} className="mt-0.5 text-sm font-semibold text-brand-strong">
              {teacher.role.text}
            </p>
          </div>
        </div>

        <p lang={teacher.tagline.lang} dir={teacher.tagline.dir} className="mt-4 line-clamp-2 leading-7 text-ink-2">
          {teacher.tagline.text}
        </p>

        <ul className="mt-4 flex flex-wrap gap-1.5">
          {teacher.subjects.slice(0, 3).map((s) => (
            <li
              key={s.text}
              lang={s.lang}
              dir={s.dir}
              className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold text-ink-2 ring-1 ring-line"
            >
              {s.text}
            </li>
          ))}
        </ul>

        <div className="mt-auto pt-5">
          <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
            <span className="text-sm font-semibold text-ink-3">{stat}</span>
            <ArrowForward className="size-5 shrink-0 text-ink-3 transition-[translate,color] duration-300 group-hover:text-brand-strong group-focus-visible:text-brand-strong motion-safe:rtl:group-focus-visible:-translate-x-1 motion-safe:ltr:group-focus-visible:translate-x-1" />
          </div>
        </div>
      </div>
    </Link>
  );
}
