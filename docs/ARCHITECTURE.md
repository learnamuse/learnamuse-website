# Learnamuse website: architecture and team contract

This is a redesign of https://learnamuse.com, which was WordPress with Elementor. The site is bilingual: Persian (default, right to left, `lang="fa" dir="rtl"`) and English (`lang="en" dir="ltr"`, every route mirrored under `/en/`). See **Internationalization** below.
It is deployed to **GitHub Pages** as a Next.js 16 **static export**, so no Node server runs in production.

> Next.js 16.4 has breaking changes compared with older versions. Read `node_modules/next/dist/docs/` before using an API you're unsure of (see AGENTS.md).

## Hard constraints
- `output: "export"` and `trailingSlash: true`. Every route is emitted as `route/index.html`.
- **These routes must keep their exact URLs.** They are live and shared, and certificate links are printed or sent to people.
  - `/`, `/about-us/`, `/contact-us/`
  - `/certificates/`, `/certificates/aitoolbox/`
  - `/certificates/aitoolbox/<slug>/`, for the 21 slugs in `content/certificates.json`
  - `/teachers/` (locked) and `/teachers/<slug>/` for every **published** teacher in `content/teachers.json`. Single teacher pages are deliberately not locked: admins publish and unpublish them from the bot.
  - English mirrors live under `/en/` (`/en/`, `/en/about-us/`, … `/en/certificates/aitoolbox/<slug>/`). Never move a Persian URL.
- Static export cannot use: server actions, `cookies()`, `headers()`, request-dependent route handlers, rewrites, redirects, or proxy. Dynamic routes need `generateStaticParams()` and `export const dynamicParams = false`.
- Base path: the site may be served from `/learnamuse-website` (github.io) or from `/` (custom domain).
  - `next/link` and `next/image` handle the base path automatically.
  - Raw `<img src>`, CSS `url()`, and `fetch()` of static files **must** use `asset()` from `src/lib/url.ts`.
- Images: use `next/image` with root-relative `/images/...` paths. The custom loader (`src/lib/image-loader.ts`) maps them to build-time WebP variants in `public/_img/`, which `scripts/optimize-images.mjs` generates.

## Content (single source of truth)
- `content/site.json`: name, tagline, logos, nav, footer, contact channels.
- `content/pages.json`: copy for home, about, and contact (plus the contact form field definitions).
- `content/bot.json`: copy for `/bale-bot/`.
- `content/certificates.json`: courses and certificates (Persian fields plus `nameEn`, `titleEn`, ISO dates, `durationHours`).
- `content/en/{site,pages,bot}.json`: English mirrors, same shapes and same zod schemas as the Persian files.
- `content/en/courses.json`: English course fields (`title`, `partner`, `partnerLabel`) and a salutation map (`"سرکار خانم": "Ms."`). Schema: `CoursesEnSchema`.
- `src/lib/content.ts`: zod-validated loaders, server-only (client components receive data as props). Locale-aware: `getSite(locale)`, `getPages(locale)`, `getBot(locale)`, `getCourseView(slug, locale)`, `getCourseViews(locale)`, `getCertificateViews(locale, course?)`, `getCertificateView(locale, course, slug)`, `brandName(locale)`, `brandAlt(locale)`. The views carry display-ready fields (Persian digits for fa; `Intl` dates like "March 8, 2025" and "7 hours" for en) and localized routes. The raw `getCourses()` / `getCertificates()` stay for static params, the sitemap and `/data/certificates.json`.
- `content/teachers.json`: public teacher profiles (`TeachersFileSchema` in `src/lib/schemas.ts`; one file, bilingual `{ fa, en? }` fields, English falls back to Persian). `published: false` = **draft**: no page, no sitemap entry, no route in a production build; drafts are shown (with `isDraft`) in `next dev` and with `TEACHERS_DRAFTS=1`. Loaders: `getTeachers()`, `getTeacherViews(locale)`, `getTeacherView(locale, slug)`, `getTeacherViewsForCourse(locale, course)`. Photos live in `public/images/teachers/<slug>.<ext>`. Managed from the Learnamuse bot (web panel or Bale chat), which commits this file and the photo through the GitHub API (bot repo: `website_teachers.py`, `docs/WEBSITE_TEACHERS.md`); the bot writes only published teachers and matches its entries by `botSlug`. `npm run teacher` (see **Adding a teacher**) remains for developers. While no teacher is published, the `[slug]` pages return the placeholder `TEACHER_PLACEHOLDER_SLUG` from `generateStaticParams()` (an empty array fails a static export) and `postbuild` (`scripts/prune-placeholders.ts`) deletes it from `out/`.
- `npm run validate` checks both locales (schemas, images, nav routes, every course and salutation has an English entry) and teachers (course slugs exist, photo/video files exist with exact case, salutations have English, warnings for published teachers without English text or photo).
- `scripts/published-routes.json` (route lock): every route ever published; validation fails if one disappears. `cert:add` and `npm run validate -- --update-routes` add routes. Single teacher pages (`/teachers/<slug>/`) are never locked, so the bot can take a page down.
- `public/images/**`: all images from the old site. Paths mirror the old `wp-content/uploads/` folder.

## Design tokens
Defined in `src/app/globals.css` and exposed as Tailwind colors: `brand`, `brand-strong`, `brand-soft`, `brand-ink`, `gold`, `gold-soft`, `bg`, `surface`, `surface-2`, `ink`, `ink-2`, `ink-3`, `line`. Also `rounded-card` and `shadow-card`. The site is light-only (no dark mode). The font is Vazirmatn (`next/font`).

## File ownership (agents must not edit each other's files)
| Area | Owner |
|---|---|
| `src/app/**/page.tsx`, `src/app/**/layout.tsx`, `src/app/global-not-found.tsx`, `src/app/globals.css`, `src/components/**` | Frontend / design |
| `src/components/i18n/**` (language toggle, switch overlay, boot script) | Motion |
| `src/lib/i18n/**` (locale contract, UI dictionary) | i18n (config.ts: don't change existing exports) |
| `src/app/data/**` (static JSON endpoints), `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/manifest.ts` | Backend |
| `scripts/**`, `.github/**`, `public/.nojekyll`, `public/CNAME`, `package.json` scripts | Backend |
| `src/lib/content.ts`, `src/lib/url.ts`, `src/lib/image-loader.ts`, `next.config.ts`, `content/**` | Shared. Change only if necessary, and say so in your report. |

Both agents may add npm dependencies (`npm i <pkg>@<exact-version>`).

## Contact
There is no form or contact backend. Contact pages link to the channels in `content/site.json` → `contact`: Telegram is the channel for website visitors; the Bale bot's support section is only for existing bot members.

## Internationalization (Persian + English)

### Routing and file layout
```
src/app/
  (fa)/layout.tsx          root layout: <html lang="fa" dir="rtl">   (route group: adds nothing to the URL)
  (fa)/page.tsx, about-us/, contact-us/, bale-bot/, certificates/[course]/[slug]/   (unchanged Persian URLs)
  en/layout.tsx            root layout: <html lang="en" dir="ltr">
  en/page.tsx, about-us/, …                                                         (/en/… mirrors)
  global-not-found.tsx     the 404 (→ out/404.html); needs experimental.globalNotFound in next.config.ts
  sitemap.ts robots.ts manifest.ts data/certificates.json/route.ts   (no layout; locale-independent)
src/components/
  site/RootDocument.tsx    <html>/<head>/<body> + site frame (skip link, Header, main, Footer, MotionRuntime,
                           LangSwitchOverlay); fonts and global CSS are imported here. Used by both layouts and the 404.
  pages/*Page.tsx          one body per page, taking `locale`, plus its `*Metadata(locale, …)` and static params
  i18n/                    language toggle + switch animation (motion agent)
src/lib/i18n/config.ts     LOCALES, LOCALE_META, localizedRoute(), switchLocalePath(), hardHref() …
src/lib/i18n/dictionaries.ts  UI strings: `fa` (the exact Persian text) and `en: Dictionary` (typed against fa)
```
Route files are thin: they call the shared page component with `locale="fa"` or `"en"`. Two root layouts mean that switching language is always a full page load.

### Rules
- **Strings:** page copy comes from `content/` (per locale); every other UI string (buttons, headings in components, aria-labels, sr-only text, metadata titles) comes from `getDictionary(locale)`. Never hard-code Persian or English in a component. Placeholders like `{name}` are filled with `fill()`, and counts with `countLabel()` (`{ one, other }` pairs) from `components/ui/format.ts`. Client components get the strings they need as props (dictionary slices are plain strings).
- **Links:** `localizedRoute(route, locale)` for every internal link (content routes stay unprefixed). Raw hard navigations and form actions use `hardHref()`.
- **SEO:** every page sets `alternates: pageAlternates(route, locale)` (canonical + `fa-IR` / `en` / `x-default` → Persian) and spreads `ogBase(locale)` into `openGraph` (`fa_IR` / `en_US`). The sitemap lists both locales with `xhtml:link` alternates.
- **Digits:** Persian pages show Persian digits (`faDigits`, `formatNumber(n, "fa")`, the `ss01` font feature scoped to `:root[lang="fa"]`); English pages show Latin digits. `NumberBadge` and `CountUp` take `locale`.
- **Direction:** use logical utilities (`ms-`, `ps-`, `start-`, `end-`, `text-start/end`, `rounded-s-`). When something must be physical, pair it with `ltr:` / `rtl:` variants. Existing cases:
  - `ArrowForward`, `ArrowBack` and `ChevronForward` mirror themselves in LTR (`ltr:-scale-x-100`); hover nudges use `--motion-dir`; `group-hover` translations are written `rtl:-translate-x-1 ltr:translate-x-1`.
  - Gradients that fade toward the end side: `bg-linear-to-l ltr:bg-linear-to-r`.
  - The `PageHeader` photo is mirrored in LTR so its subject sits away from the text.
  - Home feature stages pick the physical media side per locale.
  - The chat demo keeps "own messages right, bot left" in both directions.
  - Bot-showcase cards use `inset-inline-*`.
  - Latin text inside a Persian page (`dir="ltr"`) aligns with `rtl:text-end`.
- **Bale:** the bot works in Persian; `/en/bale-bot/` says so in a short note. Telegram is the only contact channel for website visitors.
- **Media:** English pages use the same videos and posters as the Persian ones (same `/media/...` paths in `content/en`).

## Adding a teacher
Admin quick guide (Persian + English): [docs/TEACHERS.md](TEACHERS.md).
```
npm run teacher -- add                    # interactive wizard, Persian + English prompts; new teachers are drafts
npm run teacher -- add --from t.json      # one teacher object (or an array) without questions; "photo" may be a local file
npm run teacher -- edit <slug>            # wizard pre-filled; Enter keeps a value, "-" clears it
npm run teacher -- edit <slug> --set tagline.en="..." --set featured=true --unset video
npm run teacher -- list | publish <slug> | unpublish <slug> | remove <slug>
```
Options: `--dry-run`, `-y/--yes`, `--slug`, `--bio-fa-file/--bio-en-file`, `--root <dir>` (test on a copy). Each write sets `updatedOn`, sorts teachers by `order` then slug, copies the photo to `public/images/teachers/<slug>.<ext>`, re-runs content validation and rolls everything back on failure. Slugs are permanent (the CLI refuses to change one). Preview drafts with `npm run dev` at `/teachers/<slug>/`; publish, then commit `content/teachers.json` and `public/images/teachers/` and push to `main`. Normally admins use the bot instead.
