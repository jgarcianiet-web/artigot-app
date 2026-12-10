import ExcelJS from "exceljs";

/** Vista previa de una hoja de cálculo para leerla en el móvil (la app no abre archivos de Excel). */
export type SheetPreview = { name: string; rows: string[][]; more: boolean }[];

const MAX_SHEETS = 10;
const MAX_ROWS = 300;
const MAX_COLS = 30;

const dateFmt = new Intl.DateTimeFormat("es-ES", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" });

function cellText(c: ExcelJS.Cell) {
  const v = c.value;
  if (v == null) return "";
  if (v instanceof Date) return dateFmt.format(v);
  if (typeof v === "object") {
    if ("result" in v) return v.result instanceof Date ? dateFmt.format(v.result) : String(v.result ?? ""); // fórmula: su resultado
    if ("richText" in v) return v.richText.map((t) => t.text).join("");
    if ("text" in v) return String(v.text); // enlace
    if ("error" in v) return String(v.error);
  }
  return c.text ?? String(v);
}

/** Quita filas y columnas vacías del final. */
function trim(rows: string[][]) {
  while (rows.length && rows[rows.length - 1].every((x) => !x.trim())) rows.pop();
  const width = Math.max(0, ...rows.map((r) => r.reduce((w, x, i) => (x.trim() ? i + 1 : w), 0)));
  return rows.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? ""));
}

async function fromXlsx(data: Buffer): Promise<SheetPreview> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(data as unknown as ArrayBuffer);
  return wb.worksheets
    .filter((ws) => ws.state === "visible")
    .slice(0, MAX_SHEETS)
    .map((ws) => {
      const rows: string[][] = [];
      const last = Math.min(ws.rowCount, MAX_ROWS);
      for (let r = 1; r <= last; r++) {
        const row = ws.getRow(r);
        rows.push(Array.from({ length: Math.min(ws.columnCount, MAX_COLS) }, (_, i) => cellText(row.getCell(i + 1))));
      }
      return { name: ws.name, rows: trim(rows), more: ws.rowCount > MAX_ROWS || ws.columnCount > MAX_COLS };
    });
}

/** CSV: separado por «;» (Excel en español) o «,», con comillas. */
function fromCsv(data: Buffer): SheetPreview {
  const text = data.toString("utf8").replace(/^﻿/, "");
  const first = text.split(/\r?\n/, 1)[0] ?? "";
  const sep = (first.match(/;/g)?.length ?? 0) >= (first.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let more = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') (cell += '"'), i++;
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) row.push(cell), (cell = "");
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell), rows.push(row.slice(0, MAX_COLS)), (row = []), (cell = "");
      if (rows.length >= MAX_ROWS) {
        more = i < text.length - 1;
        break;
      }
    } else cell += ch;
  }
  if ((cell || row.length) && rows.length < MAX_ROWS) row.push(cell), rows.push(row.slice(0, MAX_COLS));
  return [{ name: "Hoja 1", rows: trim(rows), more }];
}

/** null si el formato no se puede leer aquí (Excel antiguo .xls): entonces solo se descarga. */
export async function sheetPreview(data: Buffer, mime: string): Promise<SheetPreview | null> {
  if (mime === "text/csv") return fromCsv(data);
  if (mime === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") return fromXlsx(data);
  return null;
}
