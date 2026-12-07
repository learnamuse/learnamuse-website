import type { Metadata } from "next";
import { RootDocument, rootViewport } from "@/components/site/RootDocument";
import { NotFoundPage } from "@/components/pages/NotFoundPage";
import { layoutMetadata } from "@/lib/seo";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { brandName } from "@/lib/content";

/**
 * 404 for every unmatched URL (exported as out/404.html, which GitHub Pages serves for any
 * missing path). With two root layouts there is no single layout to compose a root not-found.js
 * from, so this renders the whole Persian document itself (experimental.globalNotFound in
 * next.config.ts). The body carries a one-line English pointer for /en/ visitors.
 * Next adds <meta name="robots" content="noindex"> itself.
 */
// No parent layout applies a title template here, so the full title is spelled out.
export const metadata: Metadata = {
  ...layoutMetadata("fa"),
  title: `${getDictionary("fa").notFound.title} – ${brandName("fa")}`,
};
export const viewport = rootViewport;

export default function GlobalNotFound() {
  return (
    <RootDocument locale="fa">
      <NotFoundPage locale="fa" />
    </RootDocument>
  );
}
