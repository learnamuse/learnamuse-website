import { TeachersPage, teachersMetadata } from "@/components/pages/TeachersPage";

export const metadata = teachersMetadata("en");

export default function Page() {
  return <TeachersPage locale="en" />;
}
