import { ContactPage, contactMetadata } from "@/components/pages/ContactPage";

export const metadata = contactMetadata("fa");

export default function Page() {
  return <ContactPage locale="fa" />;
}
