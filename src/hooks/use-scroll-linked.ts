import { useLayoutEffect, useRef, useState } from "react";

/**
 * Lets the page's own scroll move a long table whose heading and column headings stay in view. A column heading can
 * only stick inside the box that scrolls the table sideways, so the heading and that box stick together, no taller
 * than the window, inside a frame as tall as they'd be unstuck, and the box follows the page as it scrolls through the
 * frame, its table moving up as its column headings move down. The box itself scrolls only sideways, so the wheel never
 * gets caught in it.
 */
export function useScrollLinked(on: boolean) {
  const frame = useRef<HTMLElement>(null);
  const stuck = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | undefined>(undefined);

  useLayoutEffect(() => {
    const f = frame.current;
    const s = stuck.current;
    const box = s?.querySelector<HTMLElement>("[data-slot=table-container]");
    const table = box?.firstElementChild as HTMLElement | null | undefined;
    if (!on || !f || !s || !box || !table) {
      setHeight(undefined);
      return;
    }
    // Moved rather than scrolled, since Chrome paints a scrolled table's rules under its pinned cells.
    const follow = () => {
      const most = Math.max(0, table.offsetHeight - box.clientHeight);
      box.style.setProperty("--scrolled", `${Math.min(most, Math.max(0, -f.getBoundingClientRect().top))}px`);
    };
    // As tall as it would be with the whole table showing: everything above the box, then the table.
    const measure = () => {
      setHeight(box.getBoundingClientRect().top - s.getBoundingClientRect().top + table.offsetHeight);
      follow();
    };
    const sized = new ResizeObserver(measure);
    sized.observe(table);
    window.addEventListener("scroll", follow, { passive: true });
    window.addEventListener("resize", measure);
    measure();
    return () => {
      box.style.removeProperty("--scrolled");
      sized.disconnect();
      window.removeEventListener("scroll", follow);
      window.removeEventListener("resize", measure);
    };
  }, [on]);

  return { frame, stuck, height };
}
