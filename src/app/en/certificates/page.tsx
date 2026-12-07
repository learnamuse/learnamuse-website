import { CertificatesPage, certificatesMetadata } from "@/components/pages/CertificatesPage";

export const metadata = certificatesMetadata("en");

export default function Page() {
  return <CertificatesPage locale="en" />;
}
