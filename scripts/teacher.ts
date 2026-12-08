/**
 * Manage public teacher profiles (content/teachers.json) from the command line.
 *
 *   npm run teacher -- add                       interactive wizard (Persian + English prompts)
 *   npm run teacher -- add --from teacher.json   non-interactive (one teacher object, or an array)
 *   npm run teacher -- edit <slug>               wizard pre-filled with current values
 *   npm run teacher -- edit <slug> --set tagline.en="..." --set featured=true [--unset video]
 *   npm run teacher -- list
 *   npm run teacher -- publish <slug> | unpublish <slug> | remove <slug>
 *
 * Every write sets updatedOn, keeps teachers sorted by order then slug, re-validates all content
 * (scripts/lib/content-check.ts) and rolls everything back on failure. Admins normally use the
 * Learnamuse bot instead (it commits content/teachers.json itself); this CLI is for developers.
 * Don't edit entries that have a botSlug here: the bot overwrites them. See docs/TEACHERS.md.
 */
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";
import {
  TEACHER_AUDIENCES,
  TEACHER_FORMATS,
  TEACHER_LANGUAGES,
  TEACHER_STATS,
  TIMELINE_KINDS,
  TeacherSchema,
  TeachersFileSchema,
  teacherRoute,
  type Teacher,
} from "../src/lib/schemas";
import { absoluteUrl } from "../src/lib/url";
import {
  ROUTES_LOCK,
  checkContent,
  existsExact,
  teacherSortKey,
  unlockRoutes,
  writeRoutesLock,
} from "./lib/content-check";
import { EndOfInput, FileTx, Prompter, clean, latinDigits, pad, parseSetValue, setPath, slugify, today, unsetPath } from "./lib/teachers";

const USAGE = `Usage: npm run teacher -- <command> [options]
  (راهنمای فارسی: docs/TEACHERS.md — افزودن، ویرایش و انتشار پروفایل آموزگاران)

Commands:
  add                         interactive wizard; asks every field (Enter skips optional fields)
  add --from <file.json>      add one teacher object (or an array of them) without questions
  edit <slug>                 wizard pre-filled with the current values (Enter keeps a value, "-" clears it)
  edit <slug> --set path=value [--set ...] [--unset path]
                              quick edits, e.g. --set tagline.en="Hands-on AI" --set featured=true
                              --set photo=./new.jpg copies a new photo; values are JSON when they parse
  list                        table of all teachers (drafts included)
  publish <slug>              make the profile public (pages + sitemap on the next deploy)
  unpublish <slug>            back to draft; removes its route from ${ROUTES_LOCK}
  remove <slug>               delete the teacher (asks to confirm) and its unused photo

Options:
  --slug <slug>               add: override the slug (default: kebab-case of the English name)
  --bio-fa-file <file>        add/edit: read the Persian bio from a text file (blank line = new paragraph)
  --bio-en-file <file>        add/edit: same for the English bio
  --dry-run                   show what would change; write nothing
  -y, --yes                   don't ask for confirmation (save / remove)
  --root <dir>                operate on another checkout (e.g. a temp copy for testing)
  -h, --help                  this help

New teachers are drafts (published: false): visible only in \`npm run dev\`. After a change, commit
content/teachers.json, public/images/teachers/ and ${ROUTES_LOCK}, then push to main to deploy (~2 minutes).`;

const TAG = "[teacher]";
function fail(msg: string): never {
  console.error(`${TAG} ${msg}`);
  process.exit(1);
}

/* ------------------------------------------------------------------ args & paths */

let parsed: ReturnType<typeof parseCli>;
function parseCli() {
  return parseArgs({
    allowPositionals: true,
    options: {
      from: { type: "string" },
      slug: { type: "string" },
      set: { type: "string", multiple: true },
      unset: { type: "string", multiple: true },
      "bio-fa-file": { type: "string" },
      "bio-en-file": { type: "string" },
      "dry-run": { type: "boolean", default: false },
      yes: { type: "boolean", short: "y", default: false },
      root: { type: "string" },
      help: { type: "boolean", short: "h", default: false },
    },
  });
}
try {
  parsed = parseCli();
} catch (err) {
  fail(`${err instanceof Error ? err.message : String(err)}\n\n${USAGE}`);
}
const { values, positionals } = parsed;
const [command, target] = positionals;
if (values.help || !command) {
  console.log(USAGE);
  process.exit(0);
}

const root = path.resolve(values.root ?? path.join(__dirname, ".."));
const teachersPath = path.join(root, "content", "teachers.json");
const lockPath = path.join(root, ROUTES_LOCK);
const publicDir = path.join(root, "public");
/** `npm run` changes cwd to the repo root; resolve user paths against where they ran it. */
const userPath = (p: string) => path.resolve(process.env.INIT_CWD ?? process.cwd(), p);
const dryRun = values["dry-run"];

/* ------------------------------------------------------------------ content I/O */

/** The section switch (`visible`) is the bot's; the CLI keeps whatever the file says. */
let sectionVisible = true;

function loadTeachers(): Teacher[] {
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(teachersPath, "utf8"));
  } catch (err) {
    fail(`cannot read ${path.relative(root, teachersPath)}: ${err instanceof Error ? err.message : String(err)}`);
  }
  const r = TeachersFileSchema.safeParse(raw);
  if (!r.success)
    fail(`content/teachers.json is invalid — fix it first (npm run validate):\n  ${r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("\n  ")}`);
  sectionVisible = r.data.visible;
  return r.data.teachers;
}

function knownCourses(): string[] {
  try {
    const certs = JSON.parse(fs.readFileSync(path.join(root, "content", "certificates.json"), "utf8"));
    return (certs.courses as Array<{ slug: string }>).map((c) => c.slug);
  } catch {
    return [];
  }
}

function knownSalutations(): Record<string, string> {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, "content", "en", "courses.json"), "utf8")).salutations ?? {};
  } catch {
    return {};
  }
}

function issues(err: z.ZodError): string {
  return err.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`).join("\n  ");
}

/** Is `/images/...` referenced anywhere else (other teachers, other content files)? */
function photoUsedElsewhere(rel: string, teachers: Teacher[], exceptSlug: string): boolean {
  if (teachers.some((t) => t.slug !== exceptSlug && t.photo === rel)) return true;
  const dirs = [path.join(root, "content"), path.join(root, "content", "en")];
  for (const d of dirs)
    for (const f of fs.existsSync(d) ? fs.readdirSync(d) : [])
      if (f.endsWith(".json") && f !== "teachers.json" && fs.readFileSync(path.join(d, f), "utf8").includes(rel)) return true;
  return false;
}

type PhotoPlan = { rel: string; src: string; dest: string };

/** A local image file → its destination under public/images/teachers/<slug>.<ext>. */
function planPhoto(input: string, slug: string): PhotoPlan {
  const src = userPath(input);
  if (!fs.existsSync(src) || !fs.statSync(src).isFile()) throw new Error(`photo not found: ${input}`);
  let ext = path.extname(src).toLowerCase();
  if (ext === ".jpeg") ext = ".jpg";
  if (![".jpg", ".png", ".webp"].includes(ext)) throw new Error(`photo must be .jpg, .jpeg, .png or .webp (got ${ext || "no extension"})`);
  const rel = `/images/teachers/${slug}${ext}`;
  return { rel, src, dest: path.join(publicDir, rel) };
}

type SaveOptions = {
  /** Copy these photos into public/. */
  photos?: PhotoPlan[];
  /** Delete these /images/... files (already checked as unused). */
  deletePhotos?: string[];
  /** Routes to take out of the lock deliberately (unpublish / remove). */
  unlock?: string[];
  summary: string;
};

/** Write teachers + photos and re-validate everything; roll back on failure. */
function save(before: Teacher[], after: Teacher[], opts: SaveOptions) {
  after.sort(teacherSortKey);
  // Anything that was public and no longer is: its route leaves the lock (this is an admin action).
  const nowPublished = new Set(after.filter((t) => t.published).map((t) => t.slug));
  const unlock = new Set(opts.unlock ?? []);
  for (const t of before) if (t.published && !nowPublished.has(t.slug)) unlock.add(teacherRoute(t.slug));

  const body = JSON.stringify({ visible: sectionVisible, teachers: after }, null, 2) + "\n";
  if (dryRun) {
    console.log(`${TAG} dry run — nothing written. ${opts.summary}`);
    for (const p of opts.photos ?? []) console.log(`${TAG} would copy ${p.src} -> public${p.rel}`);
    for (const p of opts.deletePhotos ?? []) console.log(`${TAG} would delete public${p}`);
    if (unlock.size) console.log(`${TAG} would unlock routes: ${[...unlock].join(", ")}`);
    return false;
  }

  const tx = new FileTx();
  try {
    for (const p of opts.photos ?? []) tx.copy(p.src, p.dest);
    for (const p of opts.deletePhotos ?? []) tx.remove(path.join(publicDir, p));
    tx.write(teachersPath, body);
    tx.track(lockPath);
    if (unlock.size) unlockRoutes(root, [...unlock]);
    const result = checkContent(root);
    if (result.errors.length) {
      tx.rollback();
      console.error(`${TAG} validation failed — all changes rolled back:\n  ${result.errors.join("\n  ")}`);
      process.exit(1);
    }
    writeRoutesLock(root, result.routes);
    for (const w of result.warnings.filter((w) => /teacher/i.test(w) && !w.includes(ROUTES_LOCK))) console.warn(`${TAG} warn  ${w}`);
  } catch (err) {
    tx.rollback();
    throw err;
  }
  console.log(`${TAG} ${opts.summary}`);
  if (unlock.size) console.log(`${TAG} unlocked (no longer public): ${[...unlock].join(", ")}`);
  return true;
}

function nextSteps(t: Teacher) {
  const route = teacherRoute(t.slug);
  if (t.published) console.log(`${TAG} page: ${route} and /en${route}  ->  ${absoluteUrl(route)}`);
  else console.log(`${TAG} draft — not public. Preview with \`npm run dev\` at http://localhost:3000${route}`);
  console.log(`${TAG} next: commit content/teachers.json, public/images/teachers/ and ${ROUTES_LOCK}, then push to main (deploys in ~2 minutes).`);
}

function findTeacher(teachers: Teacher[], slug: string | undefined): Teacher {
  if (!slug) fail(`missing <slug>. Known: ${teachers.map((t) => t.slug).join(", ") || "(none)"}`);
  const t = teachers.find((x) => x.slug === slug);
  if (!t) fail(`no teacher "${slug}". Known: ${teachers.map((t) => t.slug).join(", ") || "(none)"}`);
  return t;
}

function readTextFile(p: string): string {
  const f = userPath(p);
  if (!fs.existsSync(f)) fail(`file not found: ${p}`);
  return fs
    .readFileSync(f, "utf8")
    .split(/\n\s*\n/)
    .map((para) => para.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n\n");
}

/* ------------------------------------------------------------------ wizard prompts */

const KEEP_HINT = "Enter = keep / نگه‌داشتن, '-' = clear / حذف";
type Validate = (v: string) => string | null;

class Wizard {
  constructor(private p: Prompter) {}

  async read(prompt: string): Promise<string> {
    const line = await this.p.line(prompt);
    if (line === null) throw new EndOfInput();
    return line;
  }

  /** One-line answer. Enter → current (or default); "-" → cleared (optional fields only). */
  async text(label: string, o: { current?: string; def?: string; required?: boolean; validate?: Validate } = {}): Promise<string | undefined> {
    const shown = o.current ?? o.def;
    for (;;) {
      const a = clean(await this.read(`${label}${shown ? ` [${shown}]` : ""}${o.required ? "" : " (optional / اختیاری)"}: `));
      if (a === "-") {
        if (o.required) {
          console.log("  ! required / الزامی است");
          continue;
        }
        return undefined;
      }
      const v = a || shown;
      if (!v) {
        if (o.required) {
          console.log("  ! required / الزامی است");
          continue;
        }
        return undefined;
      }
      const err = o.validate?.(v);
      if (err) {
        console.log(`  ! ${err}`);
        if (!a) return v; // keep a bad current value rather than trapping the user; final validation reports it
        continue;
      }
      return v;
    }
  }

  async localized(
    faLabel: string,
    enLabel: string,
    o: {
      current?: { fa: string; en?: string };
      def?: { fa: string; en?: string };
      required?: boolean;
      enRequired?: boolean;
      maxFa?: number;
      maxEn?: number;
    } = {},
  ): Promise<{ fa: string; en?: string } | undefined> {
    const max = (n?: number): Validate => (v) => (n && v.length > n ? `too long (${v.length} > ${n}) / بیش از حد طولانی` : null);
    const fa = await this.text(`${faLabel} (فارسی) / ${enLabel} (Persian)`, {
      current: o.current?.fa,
      def: o.def?.fa,
      required: o.required,
      validate: max(o.maxFa),
    });
    if (!fa) return undefined;
    const en = await this.text(`${faLabel} (انگلیسی) / ${enLabel} (English)`, {
      current: o.current?.en,
      def: o.def?.en,
      required: o.enRequired,
      validate: max(o.maxEn),
    });
    return en ? { fa, en } : { fa };
  }

  /** Multi-line text: an empty line starts a new paragraph, two empty lines finish. */
  async multiline(label: string, o: { current?: string; required?: boolean }): Promise<string | undefined> {
    console.log(`${label}\n  (empty line = new paragraph, two empty lines = done${o.current ? `; Enter on the first line keeps the current text, '-' clears` : ""})`);
    console.log("  (خط خالی = پاراگراف جدید، دو خط خالی = پایان)");
    if (o.current) console.log(`  current / فعلی: ${o.current.slice(0, 120).replace(/\n/g, " ⏎ ")}${o.current.length > 120 ? "…" : ""}`);
    for (;;) {
      const paragraphs: string[] = [];
      let currentPara: string[] = [];
      let empties = 0;
      let first = true;
      for (;;) {
        const line = await this.p.line("  > ");
        if (line === null) {
          if (!paragraphs.length && !currentPara.length) throw new EndOfInput();
          break;
        }
        const l = clean(line);
        if (first) {
          first = false;
          if (l === "") {
            if (o.current) return o.current;
            if (!o.required) return undefined;
            console.log("  ! required / الزامی است");
            first = true;
            continue;
          }
          if (l === "-" && !o.required) return undefined;
        }
        if (l === "") {
          empties++;
          if (currentPara.length) paragraphs.push(currentPara.join(" "));
          currentPara = [];
          if (empties >= 2) break;
        } else {
          empties = 0;
          currentPara.push(l);
        }
      }
      if (currentPara.length) paragraphs.push(currentPara.join(" "));
      const text = paragraphs.join("\n\n");
      if (text) return text;
      if (!o.required) return undefined;
    }
  }

  async yesNo(label: string, def: boolean): Promise<boolean> {
    for (;;) {
      const a = clean(await this.read(`${label} ${def ? "[Y/n]" : "[y/N]"}: `)).toLowerCase();
      if (!a) return def;
      if (["y", "yes", "بله", "آره"].includes(a)) return true;
      if (["n", "no", "نه", "خیر"].includes(a)) return false;
      console.log("  ! y / n");
    }
  }

  async integer(label: string, o: { current?: number; def?: number; min?: number; max?: number; required?: boolean }): Promise<number | undefined> {
    const v = await this.text(label, {
      current: o.current?.toString(),
      def: o.def?.toString(),
      required: o.required,
      validate: (s) => {
        const n = Number(latinDigits(s));
        if (!Number.isInteger(n)) return "whole number / عدد صحیح";
        if (o.min !== undefined && n < o.min) return `≥ ${o.min}`;
        if (o.max !== undefined && n > o.max) return `≤ ${o.max}`;
        return null;
      },
    });
    return v === undefined ? undefined : Number(latinDigits(v));
  }

  /** Comma-separated values from a fixed list. */
  async enumList<T extends string>(label: string, options: readonly T[], current: T[]): Promise<T[]> {
    console.log(`  options / گزینه‌ها: ${options.join(", ")}`);
    const v = await this.text(`${label} (comma-separated / با کاما)`, {
      current: current.length ? current.join(", ") : undefined,
      validate: (s) => {
        const bad = s.split(/[,،]/).map((x) => x.trim()).filter((x) => x && !(options as readonly string[]).includes(x));
        return bad.length ? `unknown: ${bad.join(", ")} / نامعتبر` : null;
      },
    });
    if (!v) return [];
    return [...new Set(v.split(/[,،]/).map((x) => x.trim()).filter(Boolean))] as T[];
  }

  /** For list fields in edit mode: keep, re-enter, or append. */
  async listMode(label: string, items: string[]): Promise<"keep" | "replace" | "append"> {
    if (!items.length) return "replace";
    console.log(`${label} — current / فعلی:`);
    items.forEach((x, i) => console.log(`  ${i + 1}. ${x}`));
    for (;;) {
      const a = clean(await this.read("  Enter = keep / نگه‌داشتن, r = re-enter / ورود دوباره, a = add more / افزودن: ")).toLowerCase();
      if (!a) return "keep";
      if (a === "r") return "replace";
      if (a === "a") return "append";
    }
  }
}

const urlCheck: Validate = (v) => (z.string().url().safeParse(v).success ? null : "must be a full URL (https://…)");
const yearCheck = (allowPresent: boolean): Validate => (v) => {
  if (allowPresent && v === "present") return null;
  const n = Number(latinDigits(v));
  return Number.isInteger(n) && n >= 1950 && n <= 2100 ? null : `Gregorian year 1950–2100${allowPresent ? ' or "present"' : ""} (e.g. 2014)`;
};
const toYear = (v: string | undefined) => (v === undefined ? undefined : v === "present" ? ("present" as const) : Number(latinDigits(v)));

type WizardResult = { data: Record<string, unknown>; photo?: PhotoPlan; dropPhoto?: string };

/** Ask every TeacherSchema field. `cur` = existing teacher (edit) or undefined (add). */
async function runWizard(w: Wizard, cur: Teacher | undefined, teachers: Teacher[]): Promise<WizardResult> {
  const out: Record<string, unknown> = {};
  console.log(cur ? `\nEditing ${cur.slug} — ${KEEP_HINT}\n` : "\nNew teacher / آموزگار جدید — Enter skips optional fields / Enter برای رد کردن فیلدهای اختیاری\n");

  // Names and slug
  const name = (await w.localized("نام", "Name", { current: cur?.name, required: true, enRequired: true })) as { fa: string; en: string };
  out.name = name;
  let slug = cur?.slug;
  if (!slug) {
    slug = values.slug?.trim() || slugify(name.en);
    if (!slug) slug = await w.text("Slug (a-z, 0-9, -)", { required: true, validate: (v) => (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v) ? null : "kebab-case") });
    if (teachers.some((t) => t.slug === slug)) fail(`a teacher "${slug}" already exists — refusing to overwrite (use --slug for a namesake, or edit ${slug})`);
    console.log(`  slug: ${slug}  →  ${teacherRoute(slug!)}`);
  }
  out.slug = slug;

  // Salutation
  const sal = knownSalutations();
  const salOptions = ["سرکار خانم", "جناب آقای"];
  console.log(`عنوان / Salutation: 1) سرکار خانم (${sal["سرکار خانم"] ?? "Ms."})  2) جناب آقای (${sal["جناب آقای"] ?? "Mr."})  3) none / بدون عنوان`);
  const salIdx = cur?.salutation ? salOptions.indexOf(cur.salutation) : -1;
  const salCur = !cur?.salutation ? "3" : salIdx >= 0 ? String(salIdx + 1) : cur.salutation;
  const salAns = latinDigits(
    (await w.text("  1 / 2 / 3", {
      current: salCur,
      validate: (v) => (["1", "2", "3"].includes(latinDigits(v)) || v === cur?.salutation ? null : "1, 2 or 3"),
    })) ?? "3",
  );
  out.salutation = salAns === "1" ? salOptions[0] : salAns === "2" ? salOptions[1] : salAns === "3" ? null : salAns;

  // Role, tagline, bio, philosophy
  out.role = await w.localized("نقش", "Role", { current: cur?.role, def: { fa: "آموزگار لرناموز", en: "Learnamuse teacher" }, required: true });
  out.tagline = await w.localized("شعار یک‌خطی", "Tagline (one line)", { current: cur?.tagline, required: true, maxFa: 120, maxEn: 160 });
  const bioFa = values["bio-fa-file"]
    ? readTextFile(values["bio-fa-file"])
    : await w.multiline("معرفی (فارسی) / Bio (Persian), max 1500 characters:", { current: cur?.bio.fa, required: true });
  const bioEn = values["bio-en-file"]
    ? readTextFile(values["bio-en-file"])
    : await w.multiline("معرفی (انگلیسی) / Bio (English) (optional / اختیاری):", { current: cur?.bio.en });
  out.bio = bioEn ? { fa: bioFa, en: bioEn } : { fa: bioFa };
  out.philosophy = await w.localized("فلسفهٔ آموزشی", "Teaching philosophy", { current: cur?.philosophy });

  // Photo
  console.log("عکس / Photo — only with the teacher's written consent! / فقط با رضایت آموزگار (jpg/png/webp path)");
  let photo: PhotoPlan | undefined;
  let dropPhoto: string | undefined;
  out.photo = cur?.photo ?? null;
  const photoAns = await w.text("  مسیر فایل عکس / Photo file", {
    current: cur?.photo ?? undefined,
    validate: (v) => {
      if (v === cur?.photo) return null;
      try {
        planPhoto(v, slug!);
        return null;
      } catch (err) {
        return err instanceof Error ? err.message : String(err);
      }
    },
  });
  if (photoAns === undefined) {
    if (cur?.photo) dropPhoto = cur.photo;
    out.photo = null;
  } else if (photoAns !== cur?.photo) {
    photo = planPhoto(photoAns, slug!);
    if (!cur && fs.existsSync(photo.dest)) fail(`photo destination already exists: public${photo.rel} — remove it first`);
    if (cur?.photo && cur.photo !== photo.rel) dropPhoto = cur.photo;
    out.photo = photo.rel;
  }

  // Subjects
  const subjects: Array<{ fa: string; en?: string }> = [];
  const subjMode = await w.listMode("موضوع‌ها / Subjects", (cur?.subjects ?? []).map((s) => `${s.fa}${s.en ? ` / ${s.en}` : ""}`));
  if (subjMode !== "replace") subjects.push(...(cur?.subjects ?? []));
  if (subjMode !== "keep") {
    console.log("موضوع‌ها / Subjects (1–10) — empty line to finish / خط خالی برای پایان");
    while (subjects.length < 10) {
      const fa = clean(await w.read(`  موضوع ${subjects.length + 1} (فارسی) / Subject ${subjects.length + 1} (Persian): `));
      if (!fa) {
        if (subjects.length) break;
        console.log("  ! at least one subject / حداقل یک موضوع");
        continue;
      }
      const en = await w.text(`  موضوع ${subjects.length + 1} (انگلیسی) / Subject ${subjects.length + 1} (English)`);
      subjects.push(en ? { fa, en } : { fa });
    }
  }
  out.subjects = subjects;

  // Enums
  out.audiences = await w.enumList("مخاطبان / Audiences", TEACHER_AUDIENCES, cur?.audiences ?? []);
  out.formats = await w.enumList("شیوهٔ کلاس / Formats", TEACHER_FORMATS, cur?.formats ?? []);
  out.languages = await w.enumList("زبان‌های تدریس / Teaching languages", TEACHER_LANGUAGES, cur?.languages ?? []);
  out.teachingSince = toYear(
    await w.text("سال شروع تدریس (میلادی) / Teaching since (Gregorian year)", { current: cur?.teachingSince?.toString(), validate: yearCheck(false) }),
  );

  // Timeline
  const timeline: Teacher["timeline"] = [];
  const tlMode = await w.listMode(
    "سوابق / Timeline",
    (cur?.timeline ?? []).map((e) => `${e.kind}: ${e.title.fa}${e.year ? ` (${e.year}${e.until ? `–${e.until}` : ""})` : ""}`),
  );
  if (tlMode !== "replace") timeline.push(...(cur?.timeline ?? []));
  if (tlMode !== "keep") {
    console.log(`سوابق / Timeline entries — kinds: ${TIMELINE_KINDS.map((k, i) => `${i + 1}) ${k}`).join("  ")}`);
    for (;;) {
      const k = clean(await w.read(`  نوع / Kind (1–${TIMELINE_KINDS.length}, Enter = done / پایان): `));
      if (!k) break;
      const kind = (TIMELINE_KINDS as readonly string[]).includes(k) ? k : TIMELINE_KINDS[Number(latinDigits(k)) - 1];
      if (!kind) {
        console.log("  ! unknown kind / نامعتبر");
        continue;
      }
      const title = (await w.localized("  عنوان", "Title", { required: true }))!;
      const org = await w.localized("  سازمان", "Organization");
      const year = toYear(await w.text("  سال (میلادی) / Year", { validate: yearCheck(false) })) as number | undefined;
      const until = toYear(await w.text('  تا سال / Until (year or "present")', { validate: yearCheck(true) }));
      timeline.push({ kind: kind as Teacher["timeline"][number]["kind"], title, ...(org && { org }), ...(year && { year }), ...(until && { until }) });
    }
  }
  out.timeline = timeline;

  // Courses
  const courses = knownCourses();
  out.courses = await w.enumList("دوره‌ها / Courses taught", courses, cur?.courses ?? []);

  // Stats
  console.log("آمار / Stats — ONLY numbers backed by records! / فقط اعداد مستند (Enter = skip, '-' = clear)");
  const stats: Teacher["stats"] = [];
  for (const key of TEACHER_STATS) {
    const v = await w.integer(`  ${key}`, { current: cur?.stats.find((s) => s.key === key)?.value, min: 1 });
    if (v !== undefined) stats.push({ key, value: v });
  }
  out.stats = stats;

  // Video
  const mediaCheck = (re: RegExp, hint: string): Validate => (v) =>
    !re.test(v) ? hint : existsExact(publicDir, v) ? null : `file not found (case-sensitive): public${v}`;
  const src = await w.text("ویدیو / Video (/media/….mp4)", { current: cur?.video?.src, validate: mediaCheck(/^\/media\/.+\.mp4$/, "/media/<name>.mp4") });
  if (src) {
    const poster = (await w.text("  پوستر ویدیو / Video poster (/media/….jpg)", {
      current: cur?.video?.poster,
      required: true,
      validate: mediaCheck(/^\/media\/.+\.(jpe?g|png|webp)$/, "/media/<name>.jpg|png|webp"),
    }))!;
    out.video = { src, poster };
  }

  // Links
  const links: Record<string, string> = {};
  for (const key of ["telegram", "instagram", "linkedin", "aparat", "website"] as const) {
    const v = await w.text(`لینک ${key} / ${key} link`, { current: cur?.links[key], validate: urlCheck });
    if (v) links[key] = v;
  }
  out.links = links;

  out.botSlug = await w.text("شناسهٔ پروفایل در بات بله / Bale bot profile slug (7 chars)", {
    current: cur?.botSlug,
    validate: (v) => (/^[a-z0-9]{7}$/.test(v) ? null : "7 characters a-z / 0-9"),
  });

  out.featured = await w.yesNo("ویژه؟ / Featured on the teachers page?", cur?.featured ?? false);
  out.order = await w.integer("ترتیب / Order (smaller = first)", { current: cur?.order, def: cur ? undefined : 100, required: true });
  out.published = await w.yesNo("منتشر شود؟ / Publish now? (No = draft / پیش‌نویس)", cur?.published ?? false);
  out.updatedOn = today();
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  return { data: out, photo, dropPhoto };
}

/* ------------------------------------------------------------------ commands */

async function confirm(question: string): Promise<boolean> {
  if (values.yes) return true;
  const p = new Prompter();
  try {
    return await new Wizard(p).yesNo(question, false);
  } catch (err) {
    if (err instanceof EndOfInput) return false;
    throw err;
  } finally {
    p.close();
  }
}

function printSummary(t: Teacher, photo?: PhotoPlan, dropPhoto?: string) {
  console.log("\n— Summary / خلاصه —");
  console.log(JSON.stringify(t, null, 2));
  if (photo) console.log(`photo: ${photo.src} -> public${photo.rel}`);
  if (dropPhoto) console.log(`old photo public${dropPhoto} will be deleted if unused`);
  console.log(`route: ${teacherRoute(t.slug)} (${t.published ? "PUBLISHED / منتشرشده" : "draft / پیش‌نویس"})`);
}

async function cmdAddInteractive(teachers: Teacher[], existing?: Teacher) {
  const p = new Prompter();
  const w = new Wizard(p);
  try {
    const r = await runWizard(w, existing, teachers);
    const parsedT = TeacherSchema.safeParse(r.data);
    if (!parsedT.success) {
      console.error(`${TAG} the teacher is not valid — nothing saved:\n  ${issues(parsedT.error)}`);
      console.error(`${TAG} your answers as JSON (fix and use \`add --from <file>\`):\n${JSON.stringify(r.data, null, 2)}`);
      process.exit(1);
    }
    const t = parsedT.data;
    printSummary(t, r.photo, r.dropPhoto);
    if (!values.yes && !(await w.yesNo("ذخیره شود؟ / Save?", false))) {
      console.log(`${TAG} cancelled — nothing saved / لغو شد`);
      return;
    }
    p.close();
    const after = teachers.filter((x) => x.slug !== t.slug).concat(t);
    const dropPhotos = r.dropPhoto && r.dropPhoto !== t.photo && !photoUsedElsewhere(r.dropPhoto, teachers, t.slug) ? [r.dropPhoto] : [];
    const ok = save(teachers, after, {
      photos: r.photo ? [r.photo] : [],
      deletePhotos: dropPhotos,
      summary: `${existing ? "updated" : "added"} ${t.name.en} (${t.name.fa})`,
    });
    if (ok) nextSteps(t);
  } catch (err) {
    if (err instanceof EndOfInput) fail(err.message);
    throw err;
  } finally {
    p.close();
  }
}

function cmdAddFrom(teachers: Teacher[], file: string) {
  const f = userPath(file);
  if (!fs.existsSync(f)) fail(`file not found: ${file}`);
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(f, "utf8"));
  } catch (err) {
    fail(`${file}: invalid JSON (${err instanceof Error ? err.message : String(err)})`);
  }
  const list: unknown[] = Array.isArray(raw) ? raw : raw && typeof raw === "object" && "teachers" in raw ? (raw as { teachers: unknown[] }).teachers : [raw];
  if (values.slug && list.length !== 1) fail("--slug only works with a single teacher");
  const added: Teacher[] = [];
  const photos: PhotoPlan[] = [];
  const slugs = new Set(teachers.map((t) => t.slug));
  for (const [i, item] of list.entries()) {
    if (!item || typeof item !== "object") fail(`${file}[${i}]: not an object`);
    const data = { published: false, ...(item as Record<string, unknown>), updatedOn: today() } as Record<string, unknown>;
    const nameEn = (data.name as { en?: string } | undefined)?.en;
    if (values.slug) data.slug = values.slug;
    if (!data.slug && nameEn) data.slug = slugify(nameEn);
    const slug = String(data.slug ?? "");
    if (slugs.has(slug)) fail(`a teacher "${slug}" already exists — refusing to overwrite (use edit, or a different slug)`);
    slugs.add(slug);
    // A local file path for `photo` is copied to /images/teachers/<slug>.<ext>.
    if (typeof data.photo === "string" && !data.photo.startsWith("/images/")) {
      try {
        const plan = planPhoto(data.photo, slug);
        if (fs.existsSync(plan.dest)) fail(`photo destination already exists: public${plan.rel}`);
        photos.push(plan);
        data.photo = plan.rel;
      } catch (err) {
        fail(`${slug}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
    const r = TeacherSchema.safeParse(data);
    if (!r.success) fail(`${file}${list.length > 1 ? `[${i}]` : ""} (${slug || "no slug"}): invalid:\n  ${issues(r.error)}`);
    added.push(r.data);
  }
  if (dryRun) for (const t of added) console.log(JSON.stringify(t, null, 2));
  const ok = save(teachers, [...teachers, ...added], { photos, summary: `added ${added.map((t) => t.slug).join(", ")}` });
  if (ok) added.forEach(nextSteps);
}

function cmdEditSet(teachers: Teacher[], t: Teacher) {
  const data = structuredClone(t) as unknown as Record<string, unknown>;
  const photos: PhotoPlan[] = [];
  let dropPhoto: string | undefined;
  for (const u of values.unset ?? []) {
    if (u === "slug") fail("the slug can't be removed");
    if (u === "photo" && t.photo) dropPhoto = t.photo;
    unsetPath(data, u);
  }
  for (const s of values.set ?? []) {
    const eq = s.indexOf("=");
    if (eq < 1) fail(`--set expects path=value (got "${s}")`);
    const key = s.slice(0, eq).trim();
    const rawValue = s.slice(eq + 1);
    if (key === "slug") fail("changing a slug changes the public URL — add the teacher under the new slug and remove the old one instead");
    if (key === "updatedOn") fail("updatedOn is set automatically");
    if (key === "photo" && rawValue && !rawValue.startsWith("/images/") && rawValue !== "null") {
      try {
        const plan = planPhoto(rawValue, t.slug);
        photos.push(plan);
        if (t.photo && t.photo !== plan.rel) dropPhoto = t.photo;
        data.photo = plan.rel;
      } catch (err) {
        fail(err instanceof Error ? err.message : String(err));
      }
      continue;
    }
    let value = parseSetValue(rawValue);
    // A numeric/boolean-looking value for a text field: keep it as text.
    const probe = structuredClone(data);
    setPath(probe, key, value);
    if (typeof value !== "string" && !TeacherSchema.safeParse(probe).success) {
      const asText = structuredClone(data);
      setPath(asText, key, rawValue);
      if (TeacherSchema.safeParse(asText).success) value = rawValue;
    }
    if (key === "photo" && value === null && t.photo) dropPhoto = t.photo;
    setPath(data, key, value);
  }
  data.updatedOn = today();
  const r = TeacherSchema.safeParse(data);
  if (!r.success) fail(`invalid after --set/--unset — nothing saved:\n  ${issues(r.error)}`);
  const next = r.data;
  const after = teachers.map((x) => (x.slug === t.slug ? next : x));
  const deletePhotos = dropPhoto && dropPhoto !== next.photo && !photoUsedElsewhere(dropPhoto, teachers, t.slug) ? [dropPhoto] : [];
  if (dryRun) console.log(JSON.stringify(next, null, 2));
  const ok = save(teachers, after, { photos, deletePhotos, summary: `updated ${t.slug}` });
  if (ok) nextSteps(next);
}

function cmdList(teachers: Teacher[]) {
  if (!teachers.length) return console.log(`${TAG} no teachers yet — add one with: npm run teacher -- add`);
  const rows = [...teachers].sort(teacherSortKey).map((t) => [
    t.slug,
    t.name.en,
    t.name.fa,
    t.published ? "yes" : "draft",
    t.featured ? "yes" : "",
    String(t.order),
    t.updatedOn,
  ]);
  const head = ["slug", "name (en)", "name (fa)", "published", "featured", "order", "updatedOn"];
  const widths = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)));
  const line = (r: string[]) => r.map((c, i) => pad(c, widths[i])).join("  ");
  console.log(line(head));
  console.log(widths.map((n) => "-".repeat(n)).join("  "));
  rows.forEach((r) => console.log(line(r)));
  const drafts = teachers.filter((t) => !t.published).length;
  console.log(`\n${teachers.length} teacher(s), ${teachers.length - drafts} published, ${drafts} draft(s).`);
}

function cmdPublish(teachers: Teacher[], t: Teacher, published: boolean) {
  const route = teacherRoute(t.slug);
  if (t.published === published) {
    console.log(`${TAG} ${t.slug} is already ${published ? "published" : "a draft"}.`);
    // A stale lock entry for a draft is still cleaned up (unpublish is the deliberate way to unlock).
    if (!published && !dryRun) unlockRoutes(root, [route]);
    return;
  }
  const next = { ...t, published, updatedOn: today() };
  const ok = save(teachers, teachers.map((x) => (x.slug === t.slug ? next : x)), {
    unlock: published ? [] : [route],
    summary: `${published ? "published" : "unpublished (now a draft)"} ${t.slug}`,
  });
  if (ok) nextSteps(next);
}

async function cmdRemove(teachers: Teacher[], t: Teacher) {
  console.log(`${TAG} remove ${t.slug} — ${t.name.en} (${t.name.fa})${t.published ? `; its public page ${teacherRoute(t.slug)} will disappear` : ""}`);
  if (!dryRun && !(await confirm("حذف شود؟ / Really remove?"))) {
    console.log(`${TAG} cancelled — nothing removed / لغو شد`);
    return;
  }
  const deletePhotos =
    t.photo && existsExact(publicDir, t.photo) && !photoUsedElsewhere(t.photo, teachers, t.slug) ? [t.photo] : [];
  if (t.photo && !deletePhotos.length) console.log(`${TAG} keeping public${t.photo} (used elsewhere or missing)`);
  const ok = save(teachers, teachers.filter((x) => x.slug !== t.slug), {
    deletePhotos,
    unlock: [teacherRoute(t.slug)],
    summary: `removed ${t.slug}${deletePhotos.length ? ` and public${deletePhotos[0]}` : ""}`,
  });
  if (ok) console.log(`${TAG} next: commit content/, public/images/teachers/ and ${ROUTES_LOCK}, then push to main.`);
}

/* ------------------------------------------------------------------ main */

async function main() {
  const teachers = loadTeachers();
  switch (command) {
    case "add":
      if (target) fail(`add takes no positional argument (got "${target}")`);
      if (values.from) return cmdAddFrom(teachers, values.from);
      return cmdAddInteractive(teachers);
    case "edit": {
      const t = findTeacher(teachers, target);
      if (values.set?.length || values.unset?.length) return cmdEditSet(teachers, t);
      if (values.slug) fail("--slug can't be used with edit (slugs are permanent URLs)");
      return cmdAddInteractive(teachers, t);
    }
    case "list":
    case "ls":
      return cmdList(teachers);
    case "publish":
      return cmdPublish(teachers, findTeacher(teachers, target), true);
    case "unpublish":
      return cmdPublish(teachers, findTeacher(teachers, target), false);
    case "remove":
    case "rm":
      return cmdRemove(teachers, findTeacher(teachers, target));
    default:
      fail(`unknown command "${command}"\n\n${USAGE}`);
  }
}

main().catch((err) => {
  console.error(`${TAG} ${err instanceof Error ? err.stack ?? err.message : String(err)}`);
  process.exit(1);
});
