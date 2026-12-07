import type { Metadata } from "next";
import { CertificatePage, certificateMetadata, certificateStaticParams } from "@/components/pages/CertificatePage";

type Props = { params: Promise<{ course: string; slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = certificateStaticParams;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { course, slug } = await params;
  return certificateMetadata("en", course, slug);
}

export default async function Page({ params }: Props) {
  const { course, slug } = await params;
  return <CertificatePage locale="en" course={course} slug={slug} />;
}
