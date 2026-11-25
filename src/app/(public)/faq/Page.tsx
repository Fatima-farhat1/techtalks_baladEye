import type { Metadata } from "next";
import { FaqList } from "@/components/info/FaqList";
import { InfoPage } from "@/components/info/InfoPage";

export const metadata: Metadata = { title: "FAQ" };

export default function FaqPage() {
  return (
    <InfoPage title="Frequently asked questions" intro="Quick answers about reporting, reviews, statuses and privacy.">
      <FaqList />
    </InfoPage>
  );
}
