// Downloads an array of flat objects as a CSV file (opens fine in Excel / Google Sheets).
const cell = (value) => {
  let s = value === null || value === undefined ? "" : String(value);
  // Stop spreadsheet formulas coming from user-entered text (e.g. a donation titled "=HYPERLINK(...)")
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export function downloadCsv(filename, rows) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const lines = [headers.map(cell).join(",")];
  rows.forEach((r) => lines.push(headers.map((h) => cell(r[h])).join(",")));
  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
