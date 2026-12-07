import type { Metadata } from "next";
import { CoursePage, courseMetadata, courseStaticParams } from "@/components/pages/CoursePage";

type Props = { params: Promise<{ course: string }> };

export const dynamicParams = false;
export const generateStaticParams = courseStaticParams;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { course } = await params;
  return courseMetadata("en", course);
}

export default async function Page({ params }: Props) {
  const { course } = await params;
  return <CoursePage locale="en" slug={course} />;
}
