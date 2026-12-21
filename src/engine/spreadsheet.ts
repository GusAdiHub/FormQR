import type { CellObject } from "xlsx";

export const MAX_CODES = 500;
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
const header = "kode_panitia";
const controls = /\p{Cc}/u;

export type CodeRow = { row: number; code: string };
type Issue = { row?: number; message: string };
export type ImportResult = {
  sheet?: string;
  rows: CodeRow[];
  errors: Issue[];
  warnings: Issue[];
  duplicateCount: number;
  validRows: CodeRow[];
};
type InputCell = {
  column: number;
  value: string;
  problem?: string;
  numeric?: boolean;
};
type InputRow = { number: number; cells: InputCell[] };

function* csvRows(bytes: ArrayBuffer): Generator<InputRow> {
  let input: string;
  try {
    input = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error(
      "CSV tidak dapat dibaca. Simpan file dengan encoding UTF-8.",
    );
  }
  const field = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n|\n|\r|$)/y;
  let offset = 0;
  let number = 1;
  let start = 1;
  let column = 0;
  let cells: InputCell[] = [];

  while (offset < input.length) {
    field.lastIndex = offset;
    const match = field.exec(input);
    if (!match)
      throw new Error(
        `CSV pada baris ${number} rusak. Periksa tanda kutip dan pemisah koma.`,
      );
    const [, quoted, plain, separator] = match;
    const value = quoted === undefined ? plain : quoted.replaceAll('""', '"');
    if (value.trim() || controls.test(value)) {
      cells.push({
        column,
        value,
        problem: value.trimStart().startsWith("=")
          ? "Formula tidak diizinkan."
          : undefined,
      });
    }
    offset = field.lastIndex;
    number += quoted?.match(/\r\n|\n|\r/g)?.length ?? 0;
    column++;
    if (separator !== ",") {
      if (cells.length) yield { number: start, cells };
      number++;
      start = number;
      cells = [];
      column = 0;
    }
  }

  if (cells.length) yield { number: start, cells };
}

async function xlsxRows(bytes: ArrayBuffer) {
  const signature = new Uint8Array(bytes, 0, Math.min(bytes.byteLength, 4));
  if (signature.join() !== "80,75,3,4")
    throw new Error("File XLSX rusak atau formatnya tidak sesuai.");
  const { read, utils } = await import("xlsx");
  const options = { type: "array", WTF: true } as const;
  const metadata = read(bytes, { ...options, sheets: [] });
  const name = metadata.SheetNames.find(
    (_, index) => !metadata.Workbook?.Sheets?.[index]?.Hidden,
  );
  if (!name) throw new Error("Tidak ada sheet yang terlihat.");

  const workbook = read(bytes, {
    ...options,
    sheets: name,
    cellDates: true,
    cellText: true,
    cellFormula: true,
    cellHTML: false,
    sheetStubs: true,
  });
  if (workbook.bookType !== "xlsx")
    throw new Error("Format workbook bukan XLSX.");
  const sheet = workbook.Sheets[name];
  if (!sheet) throw new Error("Sheet XLSX tidak dapat dibaca.");
  const rows = new Map<number, InputCell[]>();
  for (const address of Object.keys(sheet)) {
    if (!/^[A-Z]+[1-9]\d*$/.test(address)) continue;
    const cell: CellObject = sheet[address];
    const { c: column, r } = utils.decode_cell(address);
    const problem =
      cell.f !== undefined || cell.F !== undefined
        ? "Formula tidak diizinkan."
        : cell.t === "e" || cell.t === "d" || cell.t === "b"
          ? "Gunakan teks. Sel error, tanggal, dan boolean tidak diizinkan."
          : undefined;
    const numeric = cell.t === "n";
    const value = String(numeric ? (cell.w ?? cell.v ?? "") : (cell.v ?? ""));
    if (!problem && !value.trim() && !controls.test(value)) continue;
    const row = r + 1;
    const cells = rows.get(row) ?? [];
    cells.push({ column, problem, value, numeric });
    rows.set(row, cells);
  }
  return {
    name,
    rows: [...rows.entries()]
      .sort(([a], [b]) => a - b)
      .map(([number, cells]) => ({ number, cells })),
  };
}

function validateRows(input: Iterable<InputRow>, sheet?: string): ImportResult {
  const result: ImportResult = {
    sheet,
    rows: [],
    errors: [],
    warnings: [],
    duplicateCount: 0,
    validRows: [],
  };
  const seen = new Map<string, number[]>();
  let heading = true;
  let validHeader = true;
  let count = 0;

  for (const { number: row, cells } of input) {
    const cell = cells.find(({ column }) => column === 0);
    const code = cell?.value.trim() ?? "";
    if (cells.some(({ column }) => column > 0)) {
      result.errors.push({
        row,
        message: "Gunakan hanya kolom A sesuai template.",
      });
    }
    if (heading) {
      heading = false;
      if (cell?.problem || code.toLowerCase() !== header) {
        validHeader = false;
        result.errors.push({
          row,
          message: "Header kolom A harus kode_panitia. Gunakan template.",
        });
      }
      continue;
    }

    if (++count > MAX_CODES) {
      result.rows = [];
      result.errors.push({
        message: `File melebihi batas ${MAX_CODES} kode per batch.`,
      });
      return result;
    }

    const problem =
      cell?.problem ||
      (!code
        ? "Kode kosong."
        : controls.test(cell?.value ?? "") || Array.from(code).length > 128
          ? "Kode maksimal 128 karakter dan tidak boleh mengandung karakter kontrol."
          : "");
    if (problem) {
      result.errors.push({ row, message: problem });
      continue;
    }

    if (cell?.numeric) {
      result.warnings.push({
        row,
        message:
          "Sel numerik berisiko kehilangan nol awal. Gunakan format Text.",
      });
    }
    const key = code.toLowerCase();
    const entries = seen.get(key) ?? [];
    entries.push(row);
    seen.set(key, entries);
    result.rows.push({ row, code });
  }

  for (const rows of seen.values()) {
    if (rows.length === 1) continue;
    result.duplicateCount += rows.length;
    result.errors.push({
      row: rows[0],
      message: `Kode duplikat pada baris ${rows.join(", ")}.`,
    });
  }
  if (heading)
    result.errors.push({
      message: "Header kode_panitia tidak ditemukan. Gunakan template.",
    });
  else if (!count)
    result.errors.push({
      message: "Tambahkan minimal satu kode di bawah header.",
    });
  if (validHeader) {
    const invalidRows = new Set(result.errors.map(({ row }) => row));
    result.validRows = result.rows.filter(
      ({ row, code }) =>
        !invalidRows.has(row) && seen.get(code.toLowerCase())?.length === 1,
    );
  }
  return result;
}

export async function importSpreadsheet(
  name: string,
  bytes: ArrayBuffer,
): Promise<ImportResult> {
  if (bytes.byteLength > MAX_FILE_BYTES)
    throw new Error("Ukuran file maksimal 5 MB.");
  const extension = name.split(".").pop()?.toLowerCase();
  if (extension === "csv") return validateRows(csvRows(bytes));
  if (extension === "xlsx") {
    let workbook;
    try {
      workbook = await xlsxRows(bytes);
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === "Tidak ada sheet yang terlihat."
      )
        throw error;
      throw new Error(
        "XLSX tidak dapat dibaca. Periksa file atau gunakan template.",
        { cause: error },
      );
    }
    return validateRows(workbook.rows, workbook.name);
  }
  throw new Error("Pilih file XLSX atau CSV.");
}

export async function createTemplate(format: "csv" | "xlsx") {
  const rows = [[header], ["acara001"], ["acara002"], ["humas001"]];
  if (format === "csv")
    return new Blob([rows.join("\r\n") + "\r\n"], {
      type: "text/csv;charset=utf-8",
    });
  const { utils, write } = await import("xlsx");
  const book = utils.book_new();
  utils.book_append_sheet(book, utils.aoa_to_sheet(rows), "Kode panitia");
  const bytes: ArrayBuffer = write(book, { type: "array", bookType: "xlsx" });
  return new Blob([bytes], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}
