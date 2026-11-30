import type { ReactNode } from "react";
import { SectionPage } from "@/components/section-page";

const pages = [{ key: "camps", name: "Camps", to: "/clubspot" }];

export type ClubspotPageKey = "camps";

/** One page of Clubspot: what syncs from Clubspot, read only. */
export function ClubspotPage({ current, children }: { current: ClubspotPageKey; children: ReactNode }) {
  return (
    <SectionPage title="Clubspot" pages={pages} current={current}>
      {children}
    </SectionPage>
  );
}
