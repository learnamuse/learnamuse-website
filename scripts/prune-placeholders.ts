/**
 * postbuild: delete placeholder pages from the static export.
 *
 * With no published teacher, /teachers/[slug] exports a single placeholder page
 * (TEACHER_PLACEHOLDER_SLUG, a noindex not-found page) because `output: "export"` fails on an empty
 * generateStaticParams(). It must not be deployed, so remove it from out/ (or NEXT_DIST_DIR).
 */
import fs from "node:fs";
import path from "node:path";
import { TEACHER_PLACEHOLDER_SLUG } from "../src/lib/schemas";

const root = path.join(__dirname, "..");
const outDir = path.resolve(root, process.env.NEXT_DIST_DIR || "out");
for (const prefix of ["", "en"]) {
  const dir = path.join(outDir, prefix, "teachers", TEACHER_PLACEHOLDER_SLUG);
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
    console.log(`[prune] removed placeholder ${path.relative(root, dir)}/`);
  }
}
