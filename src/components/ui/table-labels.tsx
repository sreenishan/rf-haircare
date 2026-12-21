"use client";

import { useEffect, useRef } from "react";

/**
 * Copies each column heading onto its cells (data-label), so that on phones a
 * table can show every row as a card of "Label: value" lines (see .rtable in
 * globals.css). Without JavaScript the table simply scrolls sideways.
 */
export function TableLabels() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const table = ref.current?.parentElement?.querySelector("table");
    if (!table) return;
    const label = () => {
      const heads = [...table.querySelectorAll("thead th")].map((th) => (th.textContent ?? "").trim());
      for (const row of table.querySelectorAll("tbody tr")) {
        let col = 0;
        for (const cell of row.children) {
          const span = Number(cell.getAttribute("colspan") ?? 1);
          if (span === 1) cell.setAttribute("data-label", heads[col] ?? "");
          col += span;
        }
      }
      table.classList.add("rtable-ready");
    };
    label();
    const mo = new MutationObserver(label);
    mo.observe(table, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);
  return <span ref={ref} hidden />;
}
