import { HomePage, homeMetadata } from "@/components/pages/HomePage";

export const metadata = homeMetadata("fa");

export default function Page() {
  return <HomePage locale="fa" />;
}
