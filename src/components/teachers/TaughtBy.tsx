import Link from "@/components/ui/AppLink";
import { getTeacherViewsForCourse } from "@/lib/content";
import { getDictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";
import { ArrowForward } from "@/components/ui/icons";
import { pressable } from "@/components/ui/styles";
import { TeacherAvatar } from "./TeacherAvatar";

/** "Taught by" strip for a course page: avatar pills linking to the teachers. Renders nothing without teachers. */
export function TaughtBy({ course, locale, className = "" }: { course: string; locale: Locale; className?: string }) {
  const teachers = getTeacherViewsForCourse(locale, course);
  if (!teachers.length) return null;
  const t = getDictionary(locale).teachers;
  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`}>
      <p className="text-sm font-bold text-ink-3">{t.taughtBy}</p>
      <ul className="flex flex-wrap gap-2">
        {teachers.map((teacher) => (
          <li key={teacher.slug}>
            <Link
              href={teacher.route}
              className={`group inline-flex items-center gap-2.5 rounded-full border border-line bg-surface py-1 pe-4 ps-1 text-sm font-bold text-ink shadow-card hover:border-brand hover:text-brand-strong ${pressable}`}
            >
              <TeacherAvatar
                teacher={teacher}
                alt=""
                sizes="36px"
                className="size-9"
                letterClass="text-base"
              />
              {teacher.name}
              <ArrowForward className="size-4 text-ink-3 group-hover:text-brand-strong" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
