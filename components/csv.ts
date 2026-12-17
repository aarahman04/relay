import { call, Dashboard } from "./shared";
import { Filters } from "./views";

// Prefix values a spreadsheet would run as formulas.
const cell = (v: unknown) =>
  '"' +
  String(v)
    .replace(/^[\s]*[=+@-]/, "'$&")
    .replaceAll('"', '""') +
  '"';

/** Downloads every request matching the filters, 50 per API page. */
export async function exportCsv(filters: Filters) {
  const lines = ["ID,Title,Requester,Status,Updated"];
  for (let page = 0; ; page++) {
    const params = new URLSearchParams({
      ...filters,
      page: String(page),
      size: "50",
    });
    params.delete("id");
    const data: Dashboard = await call("requests?" + params);
    for (const i of data.items)
      lines.push(
        [i.id, i.title, i.name, i.status, i.updated].map(cell).join(","),
      );
    if ((page + 1) * 50 >= data.total) break;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([lines.join("\r\n")], { type: "text/csv" }),
  );
  link.download = "relay.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
