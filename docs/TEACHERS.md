# پروفایل آموزگاران — راهنمای مدیر / Teacher profiles — admin guide

**روش اصلی: از بات.** سامان‌یار آموزگاران سایت را از بات لرناموز اضافه و منتشر می‌کند: در پنل وب (کاربران ← آموزگار ← «🌐 صفحه در سایت لرناموز») یا در گفتگوی بله (پروفایل آموزگار ← «🌐 صفحه در سایت لرناموز»). بات تغییر را مستقیم در `content/teachers.json` و `public/images/teachers/` همین مخزن commit می‌کند و سایت حدود ۲ دقیقه بعد به‌روز می‌شود. راهنمای کامل در مخزن بات: `docs/WEBSITE_TEACHERS.md`.
**Main path: the bot.** Admins add and publish website teachers from the Learnamuse bot (web panel or Bale chat). The bot commits `content/teachers.json` and the photo to this repository through the GitHub API; the site redeploys in about 2 minutes. Full guide in the bot repository: `docs/WEBSITE_TEACHERS.md`.

- بات فقط آموزگاران **منتشرشده** را در این فایل می‌نویسد و آن‌ها را با `botSlug` می‌شناسد؛ برداشتن از سایت، ورودی و عکس را از مخزن حذف می‌کند. / The bot writes only published teachers, matched by `botSlug`; unpublishing removes the entry and the photo.
- ورودی‌هایی که `botSlug` دارند را دستی یا با `npm run teacher` ویرایش نکنید؛ بار بعد بات آن‌ها را بازنویسی می‌کند. / Don't hand-edit entries that have a `botSlug`: the bot overwrites them on its next push.
- صفحه‌های تک‌آموزگار در قفل نشانی‌ها (`scripts/published-routes.json`) ثبت نمی‌شوند؛ فقط `/teachers/` ثابت است. / Single teacher pages are not in the route lock; only `/teachers/` is.

دستور `npm run teacher` (پایین) برای توسعه‌دهنده‌ها و حالت اضطراری می‌ماند. / The `npm run teacher` CLI below stays for developers and emergencies.

## ۱. دستورها / Commands

| دستور / Command | کار / What it does |
|---|---|
| `npm run teacher -- add` | ساخت آموزگار جدید با پرسش‌وپاسخ / interactive wizard |
| `npm run teacher -- add --from teacher.json` | افزودن از فایل، بدون پرسش / add from a file, no questions |
| `npm run teacher -- edit <slug>` | ویرایش با همان پرسش‌ها؛ Enter = بدون تغییر، `-` = حذف مقدار / wizard pre-filled; Enter keeps, `-` clears |
| `npm run teacher -- edit <slug> --set featured=true` | تغییر سریع یک فیلد / quick single-field edit (e.g. `--set tagline.en="..."`, `--unset video`) |
| `npm run teacher -- list` | فهرست آموزگاران / list all teachers |
| `npm run teacher -- publish <slug>` | انتشار عمومی / make public |
| `npm run teacher -- unpublish <slug>` | برگرداندن به پیش‌نویس / back to draft |
| `npm run teacher -- remove <slug>` | حذف آموزگار و عکسش / delete teacher and photo |
| `--dry-run` | فقط نمایش، بدون ذخیره / show only, save nothing |
| `--help` | راهنما / usage |

`<slug>` شناسهٔ انگلیسی نشانی صفحه است (مثلاً `sara-rezaei` → `/teachers/sara-rezaei/`). از نام انگلیسی ساخته می‌شود و **بعداً تغییر نمی‌کند**.
The slug is the URL name, made from the English name; it never changes once created (use `--slug` on `add` to choose another).

## ۲. پرسش‌های ویزارد / Wizard fields

فیلدهای «اختیاری» را با Enter رد کنید. / Skip optional fields with Enter.

- **نام / Name** — فارسی و انگلیسی (هر دو الزامی). / Persian and English (both required).
- **عنوان / Salutation** — ۱ سرکار خانم، ۲ جناب آقای، ۳ بدون عنوان.
- **نقش / Role** — پیش‌فرض «آموزگار لرناموز» / "Learnamuse teacher".
- **شعار / Tagline** — یک جمله، حداکثر ۱۲۰ نویسه. / One sentence, ≤ 120 characters.
- **معرفی / Bio** — چند پاراگراف؛ خط خالی = پاراگراف جدید، دو خط خالی = پایان (یا `--bio-fa-file bio.txt`). حداکثر ۱۵۰۰ نویسه.
  Paragraphs; empty line = new paragraph, two empty lines = done (or `--bio-fa-file`).
- **فلسفهٔ آموزشی / Philosophy** — اختیاری / optional.
- **عکس / Photo** — مسیر فایل jpg/png/webp؛ به `public/images/teachers/<slug>.jpg` کپی می‌شود. / copied to `public/images/teachers/`.
- **موضوع‌ها / Subjects** — ۱ تا ۱۰ مورد؛ خط خالی = پایان. / 1–10, empty line to finish.
- **مخاطبان، شیوهٔ کلاس، زبان‌ها / Audiences, formats, languages** — از گزینه‌های نمایش‌داده‌شده، با کاما. / from the listed options, comma-separated.
- **سال شروع تدریس / Teaching since** — سال **میلادی** (مثلاً 2014)؛ سال‌های سابقه خودکار محاسبه می‌شود. / Gregorian year.
- **سوابق / Timeline** — تحصیل، تجربه، گواهی، جایزه؛ Enter = پایان. / education, experience, certificate, award.
- **دوره‌ها / Courses** — شناسهٔ دوره‌های `content/certificates.json` (مثلاً `aitoolbox`).
- **آمار / Stats** — تعداد شاگرد، کارگاه، ساعت، مدرسه. / students, workshops, hours, schools.
- **ویدیو / Video** — فایل `/media/….mp4` و پوستر آن (اختیاری). / optional, with a poster.
- **لینک‌ها / Links** — تلگرام، اینستاگرام، لینکدین، آپارات، وب‌سایت (نشانی کامل https://…).
- **شناسهٔ بات / Bot slug** — شناسهٔ ۷ نویسه‌ای پروفایل در بات بله (اختیاری).
- **ویژه / Featured**، **ترتیب / Order** (عدد کوچک‌تر = بالاتر)، **انتشار / Publish** (پیش‌فرض: پیش‌نویس / default: draft).

در پایان خلاصه نمایش داده می‌شود و پس از تأیید (y) ذخیره می‌شود. اگر محتوای سایت نامعتبر شود، همه‌چیز خودکار برمی‌گردد.
A summary is shown; answer `y` to save. If validation fails, every change is rolled back.

## ۳. قوانین حریم خصوصی / Privacy rules

- **هرگز** شماره تلفن، قیمت کلاس، نام یا نمرهٔ شاگردان را منتشر نکنید. / **Never** publish phone numbers, prices, learner names or scores.
- عکس فقط با **رضایت آموزگار** (ترجیحاً کتبی). بدون عکس، حرف اول نام نمایش داده می‌شود. / Photo only with the teacher's consent; otherwise a monogram is shown.
- آمار فقط وقتی که **مستند** باشد (سوابق کلاس، گواهی‌ها). عدد تخمینی ننویسید. / Stats only when backed by records — no estimates.
- متن پروفایل را پیش از انتشار به خود آموزگار نشان دهید. / Show the profile to the teacher before publishing.

## ۴. انتشار / Publishing

1. `npm run teacher -- add` — آموزگار به‌صورت **پیش‌نویس** ساخته می‌شود. / created as a draft.
2. پیش‌نمایش: `npm run dev` و باز کردن `http://localhost:3000/teachers/<slug>/` (پیش‌نویس‌ها فقط اینجا دیده می‌شوند). / Preview drafts in dev only.
3. `npm run teacher -- publish <slug>` — هشدارها را بخوانید (مثلاً متن انگلیسی یا عکس ندارد). / Read the warnings (missing English, no photo).
4. فایل‌های `content/teachers.json` و `public/images/teachers/` را commit و به شاخهٔ `main` push کنید؛ حدود **۲ دقیقه** بعد سایت به‌روز می‌شود.
   Commit those files and push to `main`; the site deploys in about **2 minutes**.

### نمایش یا پنهان کردن کل بخش / Showing or hiding the whole section

`"visible"` در بالای `content/teachers.json` کل بخش آموزگاران را روشن یا خاموش می‌کند و از بات تنظیم می‌شود («🌐 آموزگاران در سایت»). `false`: «آموزگاران» از منو برداشته می‌شود، صفحهٔ هیچ آموزگاری و هیچ بلوک «آموزگاران این دوره» ساخته نمی‌شود، و `/teachers/` (که در route lock است) صفحهٔ خالی با noindex می‌ماند و از sitemap بیرون است. پرچم `published` آموزگاران دست نمی‌خورد.

The top-level `"visible"` in `content/teachers.json` switches the whole section and is set from the bot. `false`: no nav item, no teacher pages or "taught by" blocks; `/teachers/` (locked) stays as the empty noindex page, out of the sitemap. Teachers' `published` flags are untouched. `npm run teacher` keeps the value as it is.
