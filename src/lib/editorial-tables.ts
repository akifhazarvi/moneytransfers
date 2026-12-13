const plain = (value: string) => value.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

/**
 * What each table's scroll region is called. Every one was "Data table", so a
 * guide with four tables had four landmarks of one name (axe landmark-unique):
 * the caption, else the heading the table sits under, else its column heads.
 * A second table under the same heading is numbered.
 */
function regionName(offset: number, body: string, headings: { at: number; text: string }[]): string {
  const caption = body.match(/<caption\b[^>]*>([\s\S]*?)<\/caption>/i)?.[1];
  if (caption && plain(caption)) return plain(caption);
  const heading = headings.filter((h) => h.at < offset).pop()?.text;
  if (heading) return `Table: ${heading}`;
  const firstRow = body.match(/<tr\b[^>]*>([\s\S]*?)<\/tr>/i)?.[1] ?? "";
  const heads = [...firstRow.matchAll(/<(?:th|td)\b[^>]*>([\s\S]*?)<\/(?:th|td)>/gi)].map((c) => plain(c[1])).filter(Boolean);
  return heads.length ? `Table: ${heads.slice(0, 4).join(", ")}` : "Data table";
}

/** Layout metadata for trusted editorial HTML; sanitation remains in sanitizeHtml. */
export function formatEditorialTables(html: string): string {
  const headings = [...html.matchAll(/<h([2-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)]
    .map((h) => ({ at: h.index ?? 0, text: plain(h[2]) }))
    .filter((h) => h.text);
  const named = new Map<string, number>();
  return html.replace(/<table\b([^>]*)>([\s\S]*?)<\/table>/gi, (table, attrs: string, body: string, offset: number) => {
    if (/data-editorial-table/.test(attrs)) return table;
    const numeric = (value: string) => /^[\s\d.,+−–\-()%$€£¥₹₦₱≈<>/]+(?:\s*(?:USD|EUR|GBP|INR|PKR|PHP|BDT|CAD|AUD|%))?$/.test(value) && /\d/.test(value);
    const columns = new Map<number, boolean>();
    // Spanning tables are left-aligned: their column indices are ambiguous.
    const simple = !/\b(?:colspan|rowspan)\s*=/i.test(body);
    if (simple) body.replace(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi, (row, cells: string) => {
      let column = 0;
      cells.replace(/<(td|th)\b[^>]*>([\s\S]*?)<\/\1>/gi, (cell, tag: string, value: string) => {
        if (tag.toLowerCase() === "td") {
          const text = plain(value);
          const isNumber = numeric(text) || /^[—–−-]$/.test(text);
          columns.set(column, (columns.get(column) ?? true) && isNumber);
        }
        column++;
        return cell;
      });
      return row;
    });
    const formatted = body.replace(/<tr\b([^>]*)>([\s\S]*?)<\/tr>/gi, (_row, rowAttrs: string, cells: string) => {
      let column = 0;
      return `<tr${rowAttrs}>${cells.replace(/<(td|th)\b([^>]*)>([\s\S]*?)<\/\1>/gi, (_cell, tag: string, cellAttrs: string, value: string) => {
        const alignment = columns.get(column++) ? ' data-numeric="true"' : "";
        const scope = tag.toLowerCase() === "th" && !/\bscope\s*=/.test(cellAttrs) ? ` scope="${/<td\b/i.test(cells) ? 'row' : 'col'}"` : "";
        return `<${tag}${cellAttrs}${alignment}${scope}>${value}</${tag}>`;
      })}</tr>`;
    });
    const name = regionName(offset, body, headings).slice(0, 120);
    const seen = (named.get(name) ?? 0) + 1;
    named.set(name, seen);
    const label = (seen > 1 ? `${name} (${seen})` : name).replace(/"/g, "&quot;").replace(/</g, "&lt;");
    // The hint's words live in CSS (::before), not the HTML: the same sentence
    // above every wide table was counted as duplicate text on each guide.
    const hint = columns.size > 3 ? '<p class="editorial-table-hint" aria-hidden="true"></p>' : "";
    return `<div class="editorial-table-container">${hint}<div class="editorial-table-scroll" role="region" aria-label="${label}" tabindex="0"><table${attrs} data-editorial-table="true">${formatted}</table></div></div>`;
  });
}
