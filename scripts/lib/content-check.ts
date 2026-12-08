/**
 * Content validation shared by scripts/validate-content.ts, scripts/add-certificate.ts and scripts/teacher.ts.
 * Pure Node (no Next.js, no "server-only"): uses the same zod schemas as src/lib/content.ts.
 */
import fs from "node:fs";
import path from "node:path";
import type { z } from "zod";
import {
  BotPageSchema,
  CertificatesFileSchema,
  CoursesEnSchema,
  PagesSchema,
  SiteSchema,
  TeachersFileSchema,
  certificateRoute,
  courseRoute,
  teachersRoute,
} from "../../src/lib/schemas";

export type CertificatesFile = z.infer<typeof CertificatesFileSchema>;
export type TeachersFile = z.infer<typeof TeachersFileSchema>;
export type TeacherData = TeachersFile["teachers"][number];

export type CheckResult = {
  errors: string[];
  warnings: string[];
  /** Every route the content produces (sorted). */
  routes: string[];
};

export const STATIC_ROUTES = ["/", "/about-us/", "/contact-us/", "/certificates/", "/bale-bot/"];
export const ROUTES_LOCK = "scripts/published-routes.json";
const IMAGE_LITERAL = /["'`](\/images\/[^"'`\s$]+?\.(?:png|jpe?g|webp|svg|gif))["'`]/gi;

/** Case-sensitive existence check (macOS is case-insensitive; GitHub Pages is not). */
export function existsExact(root: string, relPosix: string): boolean {
  let dir = root;
  for (const part of relPosix.split("/").filter(Boolean)) {
    let names: string[];
    try {
      names = fs.readdirSync(dir);
    } catch {
      return false;
    }
    if (!names.includes(part)) return false;
    dir = path.join(dir, part);
  }
  return true;
}

function readJson(root: string, rel: string, errors: string[]): unknown {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
  } catch (err) {
    errors.push(`${rel}: cannot read/parse JSON (${err instanceof Error ? err.message : String(err)})`);
    return undefined;
  }
}

function zodCheck(schema: z.ZodTypeAny, data: unknown, file: string, errors: string[]) {
  const r = schema.safeParse(data);
  if (!r.success) for (const i of r.error.issues) errors.push(`${file}: ${i.path.join(".") || "(root)"}: ${i.message}`);
  return r.success;
}

/** Collect every "/images/..." string anywhere in a JSON value, with its JSON path. */
function collectImagePaths(value: unknown, at: string, out: Array<{ at: string; src: string }>) {
  if (typeof value === "string") {
    if (value.startsWith("/images/")) out.push({ at, src: value });
  } else if (Array.isArray(value)) {
    value.forEach((v, i) => collectImagePaths(v, `${at}[${i}]`, out));
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) collectImagePaths(v, at ? `${at}.${k}` : k, out);
  }
}

function walk(dir: string): string[] {
  const out: string[] = [];
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (e.isFile()) out.push(p);
  }
  return out;
}

export function certificateSortKey(file: CertificatesFile) {
  const order = new Map(file.courses.map((c, i) => [c.slug, i]));
  return (a: { course: string; slug: string }, b: { course: string; slug: string }) =>
    (order.get(a.course) ?? 1e9) - (order.get(b.course) ?? 1e9) || a.slug.localeCompare(b.slug);
}

/** Teachers are kept sorted by `order`, then slug (npm run teacher keeps them sorted). */
export function teacherSortKey(a: { order: number; slug: string }, b: { order: number; slug: string }) {
  return a.order - b.order || a.slug.localeCompare(b.slug);
}

/**
 * Locked routes of the teachers section: the index only. Single teacher pages are NOT locked: the Bale bot
 * (admin panel) publishes and unpublishes them by committing content/teachers.json, and a teacher who leaves
 * must be removable without touching scripts/published-routes.json.
 */
export function teacherRoutesFor(): string[] {
  return [teachersRoute()];
}

export function routesFor(file: CertificatesFile): string[] {
  return [
    ...STATIC_ROUTES,
    ...file.courses.map((c) => courseRoute(c.slug)),
    ...file.certificates.map((c) => certificateRoute(c.course, c.slug)),
    ...teacherRoutesFor(),
  ].sort();
}

export function readRoutesLock(root: string): string[] | null {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, ROUTES_LOCK), "utf8")).routes as string[];
  } catch {
    return null;
  }
}

function saveRoutesLock(root: string, routes: string[]) {
  const body = {
    $comment:
      "Routes that have been published and must keep working (printed/shared certificate links). " +
      "validate-content fails if any of these disappear. Updated by cert:add and `npm run validate -- --update-routes`. " +
      "Single teacher pages are not locked (the bot publishes and unpublishes them).",
    routes: [...new Set(routes)].filter((r) => !/^\/teachers\/[^/]+\/$/.test(r)).sort(),
  };
  fs.writeFileSync(path.join(root, ROUTES_LOCK), JSON.stringify(body, null, 2) + "\n");
}

/** Add routes to the lock (never removes any). */
export function writeRoutesLock(root: string, routes: string[]) {
  saveRoutesLock(root, [...(readRoutesLock(root) ?? []), ...routes]);
}

/** Remove routes from the lock: only for deliberate admin actions (unpublishing / removing a teacher). */
export function unlockRoutes(root: string, routes: string[]) {
  const prev = readRoutesLock(root);
  if (!prev) return;
  const drop = new Set(routes);
  if (prev.some((r) => drop.has(r))) saveRoutesLock(root, prev.filter((r) => !drop.has(r)));
}

export function checkContent(root: string): CheckResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const publicDir = path.join(root, "public");

  const site = readJson(root, "content/site.json", errors);
  const pages = readJson(root, "content/pages.json", errors);
  const certs = readJson(root, "content/certificates.json", errors);

  if (site !== undefined) zodCheck(SiteSchema, site, "content/site.json", errors);
  if (pages !== undefined) zodCheck(PagesSchema, pages, "content/pages.json", errors);
  const certsOk = certs !== undefined && zodCheck(CertificatesFileSchema, certs, "content/certificates.json", errors);

  // English mirrors (content/en/*): same schemas as the Persian files, plus courses.json.
  const siteEn = readJson(root, "content/en/site.json", errors);
  const pagesEn = readJson(root, "content/en/pages.json", errors);
  const botEn = readJson(root, "content/en/bot.json", errors);
  const coursesEn = readJson(root, "content/en/courses.json", errors);
  if (siteEn !== undefined) zodCheck(SiteSchema, siteEn, "content/en/site.json", errors);
  if (pagesEn !== undefined) zodCheck(PagesSchema, pagesEn, "content/en/pages.json", errors);
  if (botEn !== undefined) zodCheck(BotPageSchema, botEn, "content/en/bot.json", errors);
  const coursesEnOk = coursesEn !== undefined && zodCheck(CoursesEnSchema, coursesEn, "content/en/courses.json", errors);
  if (certsOk && coursesEnOk) {
    const file = certs as CertificatesFile;
    const en = coursesEn as z.infer<typeof CoursesEnSchema>;
    for (const c of file.courses)
      if (!en.courses[c.slug]) errors.push(`content/en/courses.json: no English entry for course "${c.slug}"`);
    for (const s of new Set(file.certificates.map((c) => c.salutation).filter((x): x is string => !!x)))
      if (!(s in en.salutations)) errors.push(`content/en/courses.json: no English salutation for "${s}"`);
  }

  // Teachers (content/teachers.json): drafts are allowed and get no route.
  const teachersRaw = readJson(root, "content/teachers.json", errors);
  const teachersOk = teachersRaw !== undefined && zodCheck(TeachersFileSchema, teachersRaw, "content/teachers.json", errors);
  const teachers: TeacherData[] = teachersOk ? TeachersFileSchema.parse(teachersRaw).teachers : [];
  if (teachersOk) {
    const T = "content/teachers.json";
    const courseSlugs = certsOk ? new Set((certs as CertificatesFile).courses.map((c) => c.slug)) : null;
    const salutationsEn = coursesEnOk ? (coursesEn as z.infer<typeof CoursesEnSchema>).salutations : null;
    const botSlugs = new Map<string, string>();
    const phoneLike = /[0-9۰-۹٠-٩][0-9۰-۹٠-٩\s-]{8,}[0-9۰-۹٠-٩]/;
    for (const t of teachers) {
      const at = `${T}: ${t.slug}`;
      if (courseSlugs) for (const c of t.courses) if (!courseSlugs.has(c)) errors.push(`${at}: unknown course "${c}" (known: ${[...courseSlugs].join(", ")})`);
      if (salutationsEn && t.salutation && !(t.salutation in salutationsEn))
        errors.push(`content/en/courses.json: no English salutation for "${t.salutation}" (teacher ${t.slug})`);
      // photo is checked with the other /images/ references below; the video lives under /media/.
      if (t.video) {
        for (const f of [t.video.src, t.video.poster])
          if (!existsExact(publicDir, f)) errors.push(`${at}: video file not found (case-sensitive): public${f}`);
      }
      if (t.photo && !t.photo.startsWith(`/images/teachers/${t.slug}.`))
        warnings.push(`${at}: photo should be /images/teachers/${t.slug}.<ext> (npm run teacher copies it there)`);
      if (t.botSlug) {
        if (botSlugs.has(t.botSlug)) errors.push(`${at}: botSlug "${t.botSlug}" is also used by ${botSlugs.get(t.botSlug)}`);
        botSlugs.set(t.botSlug, t.slug);
      }
      const texts = [t.tagline.fa, t.tagline.en, t.bio.fa, t.bio.en, t.philosophy?.fa, t.philosophy?.en];
      if (texts.some((x) => x && phoneLike.test(x)))
        warnings.push(`${at}: text contains a long number — never publish phone numbers (privacy rule)`);
      if (t.published) {
        const missing = [
          !t.tagline.en && "tagline",
          !t.bio.en && "bio",
          t.subjects.some((x) => !x.en) && "subjects",
          !t.role.en && "role",
          t.philosophy && !t.philosophy.en && "philosophy",
        ].filter(Boolean);
        if (missing.length) warnings.push(`${at}: published without English ${missing.join(", ")} (English pages fall back to Persian)`);
        if (!t.photo) warnings.push(`${at}: published without a photo (a monogram is shown; add one only with the teacher's consent)`);
      }
    }
    const sorted = [...teachers].sort(teacherSortKey);
    if (sorted.some((t, i) => t !== teachers[i])) warnings.push(`${T}: teachers are not sorted by order, slug (npm run teacher keeps them sorted)`);
  }

  // Every referenced image must exist on disk with exact casing.
  const refs: Array<{ at: string; src: string; file: string }> = [];
  for (const [file, data] of [
    ["content/site.json", site],
    ["content/pages.json", pages],
    ["content/certificates.json", certs],
    ["content/teachers.json", teachersRaw],
    ["content/en/site.json", siteEn],
    ["content/en/pages.json", pagesEn],
    ["content/en/bot.json", botEn],
  ] as const) {
    const found: Array<{ at: string; src: string }> = [];
    collectImagePaths(data, "", found);
    refs.push(...found.map((f) => ({ ...f, file })));
  }
  for (const r of refs) {
    if (!existsExact(publicDir, r.src)) errors.push(`${r.file}: ${r.at}: image not found (case-sensitive): public${r.src}`);
  }

  // Hard-coded /images/... literals in src/ must exist too.
  for (const f of walk(path.join(root, "src")).filter((p) => /\.(tsx?|jsx?|css)$/.test(p))) {
    // Ignore comments (examples in JSDoc are not real references).
    const text = fs
      .readFileSync(f, "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(^|\s)\/\/.*$/gm, "$1");
    for (const m of text.matchAll(IMAGE_LITERAL)) {
      if (!existsExact(publicDir, m[1])) errors.push(`${path.relative(root, f)}: image not found (case-sensitive): public${m[1]}`);
    }
  }

  let routes: string[] = [];
  if (certsOk) {
    const file = certs as CertificatesFile;

    // Unique slugs (course slugs; certificate slugs per course are checked by the schema).
    const dupCourses = file.courses.map((c) => c.slug).filter((s, i, a) => a.indexOf(s) !== i);
    for (const d of new Set(dupCourses)) errors.push(`content/certificates.json: duplicate course slug "${d}"`);

    // Same person twice in a course is almost always a mistake.
    const seenNames = new Map<string, string>();
    for (const c of file.certificates) {
      const key = `${c.course}/${c.nameEn.trim().toLowerCase()}`;
      if (seenNames.has(key)) warnings.push(`certificates: "${c.nameEn}" appears twice in ${c.course} (${seenNames.get(key)}, ${c.slug})`);
      seenNames.set(key, c.slug);
    }

    const sorted = [...file.certificates].sort(certificateSortKey(file));
    if (sorted.some((c, i) => c !== file.certificates[i]))
      warnings.push("content/certificates.json: certificates are not sorted by course, slug (cert:add keeps them sorted)");

    routes = routesFor(file);

    // Routes stable: everything ever published must still be produced.
    const lock = readRoutesLock(root);
    if (!lock) {
      warnings.push(`${ROUTES_LOCK} missing — run \`npm run validate -- --update-routes\` to record published routes`);
    } else {
      const have = new Set(routes);
      for (const r of lock) {
        if (have.has(r)) continue;
        // Older locks may list single teacher pages; those come and go with publish/unpublish.
        if (/^\/teachers\/[^/]+\/$/.test(r)) continue;
        errors.push(`published route disappeared: ${r} (listed in ${ROUTES_LOCK})`);
      }
      const locked = new Set(lock);
      const fresh = routes.filter((r) => !locked.has(r));
      if (fresh.length)
        warnings.push(`${fresh.length} new route(s) not yet in ${ROUTES_LOCK}: ${fresh.join(", ")} (run with --update-routes)`);
    }
  }

  // Nav must point at real routes (both locales use unprefixed routes; English is localized at render).
  if (routes.length) {
    const have = new Set(routes);
    for (const [file, data] of [["content/site.json", site], ["content/en/site.json", siteEn]] as const)
      for (const n of (data as { nav?: Array<{ route: string }> } | undefined)?.nav ?? [])
        if (!have.has(n.route)) errors.push(`${file}: nav route "${n.route}" is not a known route`);
  }

  return { errors, warnings, routes };
}
