import { TeachersPage, teachersMetadata } from "@/components/pages/TeachersPage";

export const metadata = teachersMetadata("fa");

export default function Page() {
  return <TeachersPage locale="fa" />;
}
