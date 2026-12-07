import type { ReactNode } from "react";
import { RootDocument, rootViewport } from "@/components/site/RootDocument";
import { layoutMetadata } from "@/lib/seo";

/**
 * Root layout for Persian (default locale): <html lang="fa" dir="rtl">. Every Persian URL is
 * unprefixed and unchanged (the "(fa)" route group adds nothing to the path).
 */
export const metadata = layoutMetadata("fa");
export const viewport = rootViewport;

export default function RootLayout({ children }: { children: ReactNode }) {
  return <RootDocument locale="fa">{children}</RootDocument>;
}
