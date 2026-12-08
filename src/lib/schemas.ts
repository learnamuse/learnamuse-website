/**
 * Zod schemas for /content/*.json — pure (no "server-only"), so build scripts
 * (scripts/validate-content.ts, scripts/add-certificate.ts) can share them with
 * src/lib/content.ts.
 */
import { z } from "zod";

export const imagePath = z.string().regex(/^\/images\/.+\.(png|jpe?g|webp|svg)$/i, "must be a /images/... path");
export const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "lowercase-kebab-case slug");
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const SiteSchema = z.object({
  name: z.string(),
  nameEn: z.string(),
  tagline: z.string(),
  url: z.string().url(),
  lang: z.string(),
  dir: z.enum(["rtl", "ltr"]),
  logo: z.object({ full: imagePath, mark: imagePath, markWhite: imagePath }),
  nav: z.array(z.object({ label: z.string(), route: z.string().startsWith("/") })),
  footer: z.object({ cta: z.string(), copyright: z.string() }),
  contact: z.object({
    bale: z.string().url(),
    baleHandle: z.string(),
    telegram: z.string().url(),
    telegramHandle: z.string(),
    /** no-reply sender address — not a contact channel; don't present it as a way to write to us. */
    email: z.string().email(),
  }),
  social: z.array(z.object({ label: z.string(), href: z.string().url() })),
});

const Feature = z.object({
  title: z.string(),
  body: z.string(),
  image: imagePath.nullable(),
  /** Silent looping clip shown full-bleed behind the text (takes precedence over `image`). */
  video: z
    .object({
      src: z.string().regex(/^\/media\/.+\.mp4$/),
      poster: z.string().regex(/^\/media\/.+\.(jpe?g|png|webp)$/),
    })
    .optional(),
});

export const PagesSchema = z.object({
  home: z.object({
    hero: z.object({ title: z.string(), lead: z.string(), image: imagePath }),
    features: z.array(Feature),
  }),
  about: z.object({
    title: z.string(),
    intro: z.string(),
    values: z.array(z.object({ title: z.string(), body: z.string() })),
    closing: z.string(),
  }),
  contact: z.object({
    title: z.string(),
  }),
});

export const CourseSchema = z.object({
  slug,
  titleEn: z.string(),
  titleFa: z.string(),
  partner: z.string(),
  partnerLabel: z.string(),
  durationHours: z.number().positive(),
  durationFa: z.string(),
  heldOn: isoDate,
  heldOnFa: z.string(),
  badge: imagePath,
  tools: z.array(z.object({ name: z.string(), logo: imagePath })),
});

export const CertificateSchema = z.object({
  slug,
  course: slug,
  nameFa: z.string().min(2),
  nameEn: z.string().min(2),
  salutation: z.string().nullable(),
  issuedOn: isoDate,
  issuedOnFa: z.string(),
  photo: imagePath.nullable(),
});

export const CertificatesFileSchema = z
  .object({ courses: z.array(CourseSchema), certificates: z.array(CertificateSchema) })
  .superRefine((v, ctx) => {
    const courseSlugs = new Set(v.courses.map((c) => c.slug));
    const seen = new Set<string>();
    v.certificates.forEach((c, i) => {
      if (!courseSlugs.has(c.course))
        ctx.addIssue({ code: "custom", path: ["certificates", i, "course"], message: `unknown course "${c.course}"` });
      const key = `${c.course}/${c.slug}`;
      if (seen.has(key)) ctx.addIssue({ code: "custom", path: ["certificates", i, "slug"], message: `duplicate ${key}` });
      seen.add(key);
    });
  });

/** content/bot.json: copy for the /bale-bot/ page (the Learnamuse bot on Bale). */
const sectionHead = { eyebrow: z.string(), title: z.string() };
export const BotPageSchema = z.object({
  meta: z.object({ title: z.string(), description: z.string() }),
  botUrl: z.string().url(),
  botHandle: z.string().startsWith("@"),
  hero: z.object({
    eyebrow: z.string(),
    title: z.string(),
    titleAccent: z.string(),
    lead: z.string(),
    primaryCta: z.string(),
    secondaryCta: z.string(),
    chips: z.array(z.string()),
  }),
  chat: z.object({
    title: z.string(),
    subtitle: z.string(),
    caption: z.string(),
    messages: z
      .array(
        z.object({
          from: z.enum(["bot", "user"]),
          text: z.string(),
          buttons: z.array(z.string()).optional(),
          file: z.string().optional(),
        }),
      )
      .min(1),
  }),
  steps: z.object({ ...sectionHead, lead: z.string(), items: z.array(z.object({ title: z.string(), body: z.string() })).min(1) }),
  video: z.object({
    ...sectionHead,
    lead: z.string(),
    src: z.string().regex(/^\/media\/.+\.mp4$/),
    poster: z.string().regex(/^\/media\/.+\.(jpe?g|png|webp)$/),
    duration: z.string(),
  }),
  roles: z.object({
    ...sectionHead,
    lead: z.string(),
    items: z
      .array(
        z.object({
          id: slug,
          label: z.string(),
          audience: z.string(),
          summary: z.string(),
          features: z.array(z.object({ button: z.string(), body: z.string() })).min(1),
        }),
      )
      .min(1),
  }),
  certificates: z.object({ ...sectionHead, body: z.string(), points: z.array(z.string()), cta: z.string() }),
  schools: z.object({
    ...sectionHead,
    lead: z.string(),
    models: z.array(z.object({ title: z.string(), body: z.string() })),
    points: z.array(z.string()),
    cta: z.string(),
  }),
  faq: z.object({
    ...sectionHead,
    items: z.array(
      z.object({
        q: z.string(),
        a: z.string(),
        link: z.object({ label: z.string(), href: z.string().startsWith("/") }).optional(),
      }),
    ),
  }),
  finalCta: z.object({ title: z.string(), body: z.string(), secondary: z.string() }),
});

/**
 * content/en/courses.json: English fields the certificate data doesn't carry. Salutations map the
 * Persian salutation used in content/certificates.json to its English form ("سرکار خانم" → "Ms.").
 */
export const CoursesEnSchema = z.object({
  salutations: z.record(z.string(), z.string()),
  courses: z.record(
    slug,
    z.object({ title: z.string().min(2), partner: z.string().min(2), partnerLabel: z.string().min(2) }),
  ),
});

/* ------------------------------------------------------------------ teachers */

/** Bilingual text: Persian is required; English falls back to Persian (rendered with lang="fa"). */
const localized = z.object({ fa: z.string().trim().min(1), en: z.string().trim().min(1).optional() });
const localizedFull = z.object({ fa: z.string().trim().min(2), en: z.string().trim().min(2) });

export const TEACHER_AUDIENCES = ["kids", "teens", "adults", "teachers", "schools"] as const;
export const TEACHER_FORMATS = ["online", "in-person", "private", "group"] as const;
export const TEACHER_LANGUAGES = ["fa", "en", "ar", "tr", "fr", "de"] as const;
export const TEACHER_STATS = ["students", "workshops", "hours", "schools"] as const;
export const TIMELINE_KINDS = ["education", "experience", "certificate", "award"] as const;

/**
 * One teacher (content/teachers.json). Public data only: never phone numbers, prices, learners,
 * scores or internal bot fields (the teacher rulebook forbids publishing them).
 */
export const TeacherSchema = z.object({
  slug,
  /** Only published teachers get public pages; drafts are visible in `next dev` (and with TEACHERS_DRAFTS=1). */
  published: z.boolean(),
  featured: z.boolean().default(false),
  /** Manual sort order (ascending) on the teachers index. */
  order: z.number().int().default(100),
  updatedOn: isoDate,
  name: localizedFull,
  /** Persian salutation as in certificates ("سرکار خانم" / "جناب آقای"); English via content/en/courses.json salutations. */
  salutation: z.string().nullable().default(null),
  /** Role line, e.g. «آموزگار لرناموز» / "Learnamuse teacher". */
  role: localized,
  /** One-line promise, ≤ 120 characters. */
  tagline: localized.refine((v) => v.fa.length <= 120 && (v.en?.length ?? 0) <= 160, "tagline is too long"),
  /** Paragraphs separated by a blank line. */
  bio: localized.refine((v) => v.fa.length <= 1500, "bio (fa) must be ≤ 1500 characters"),
  philosophy: localized.optional(),
  /** /images/teachers/<slug>.<ext>, published only with the teacher's consent. null → monogram avatar. */
  photo: imagePath.nullable().default(null),
  subjects: z.array(localized).min(1).max(10),
  audiences: z.array(z.enum(TEACHER_AUDIENCES)).default([]),
  formats: z.array(z.enum(TEACHER_FORMATS)).default([]),
  languages: z.array(z.enum(TEACHER_LANGUAGES)).default([]),
  /** Year (Gregorian) the teacher started teaching; years of experience are computed at build time. */
  teachingSince: z.number().int().min(1950).max(2100).optional(),
  timeline: z
    .array(
      z.object({
        kind: z.enum(TIMELINE_KINDS),
        title: localized,
        org: localized.optional(),
        year: z.number().int().min(1950).max(2100).optional(),
        /** End year, or "present". */
        until: z.union([z.number().int().min(1950).max(2100), z.literal("present")]).optional(),
      }),
    )
    .default([]),
  /** Course slugs from content/certificates.json. */
  courses: z.array(slug).default([]),
  /** Only numbers backed by records. */
  stats: z.array(z.object({ key: z.enum(TEACHER_STATS), value: z.number().int().positive() })).default([]),
  video: z
    .object({
      src: z.string().regex(/^\/media\/.+\.mp4$/),
      poster: z.string().regex(/^\/media\/.+\.(jpe?g|png|webp)$/),
    })
    .optional(),
  links: z
    .object({
      telegram: z.string().url().optional(),
      instagram: z.string().url().optional(),
      linkedin: z.string().url().optional(),
      aparat: z.string().url().optional(),
      website: z.string().url().optional(),
    })
    .default({}),
  /** The teacher's profile_slug in the Bale bot (7 chars), so the bot's /t/<slug> link can map here later. */
  botSlug: z.string().regex(/^[a-z0-9]{7}$/).optional(),
});

export const TeachersFileSchema = z
  .object({
    /** false: the whole teachers section is off (no nav item, no teacher pages, /teachers/ is an empty noindex page).
     *  Switched from the bot (website_teachers.py) by an admin. */
    visible: z.boolean().default(true),
    teachers: z.array(TeacherSchema),
  })
  .superRefine((v, ctx) => {
    const seen = new Set<string>();
    v.teachers.forEach((t, i) => {
      if (seen.has(t.slug)) ctx.addIssue({ code: "custom", path: ["teachers", i, "slug"], message: `duplicate slug ${t.slug}` });
      seen.add(t.slug);
    });
  });

export type Site = z.infer<typeof SiteSchema>;
export type Pages = z.infer<typeof PagesSchema>;
export type Course = z.infer<typeof CourseSchema>;
export type Certificate = z.infer<typeof CertificateSchema>;
export type BotPage = z.infer<typeof BotPageSchema>;
export type CoursesEn = z.infer<typeof CoursesEnSchema>;
export type Teacher = z.infer<typeof TeacherSchema>;
export type TeachersFile = z.infer<typeof TeachersFileSchema>;

/** Route helpers (pure). These URLs are live and printed on certificates; never change them. */
export const certificateRoute = (course: string, slug: string) => `/certificates/${course}/${slug}/`;
export const courseRoute = (course: string) => `/certificates/${course}/`;
export const teachersRoute = () => "/teachers/";
export const teacherRoute = (slug: string) => `/teachers/${slug}/`;
/**
 * Static export refuses an empty generateStaticParams() ("at least one route must be generated"), so while
 * no teacher is published the [slug] pages return this placeholder (and call notFound()). It can't collide
 * with a real slug (underscores are not allowed); scripts/prune-placeholders.ts deletes it after the build.
 */
export const TEACHER_PLACEHOLDER_SLUG = "__none__";
