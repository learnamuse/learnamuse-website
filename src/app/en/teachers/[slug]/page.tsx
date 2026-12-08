import type { Metadata } from "next";
import { TeacherPage, teacherMetadata, teacherStaticParams } from "@/components/pages/TeacherPage";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = teacherStaticParams;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return teacherMetadata("en", slug);
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  return <TeacherPage locale="en" slug={slug} />;
}
