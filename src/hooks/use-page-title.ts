import { useEffect } from "react";
import { pageTitle } from "@/model/page-title";

/** Names the browser tab after the page: its section, then each page inside it. */
export function usePageTitle(path: string[]) {
  const title = pageTitle(path);
  useEffect(() => {
    document.title = title;
    // Until the next page names itself, the tab shows no page's name rather than the last one's.
    return () => {
      document.title = pageTitle([]);
    };
  }, [title]);
}
