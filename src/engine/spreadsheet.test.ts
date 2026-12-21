import { expect, it } from "vitest";
import {
  createTemplate,
  importSpreadsheet,
  MAX_CODES,
  MAX_FILE_BYTES,
} from "./spreadsheet";

const csv = (input: string) =>
  importSpreadsheet("kode.csv", new TextEncoder().encode(input).buffer);

it("membaca awalan nol, kutip, koma, dan baris kosong", async () => {
  const result = await csv(' KODE_PANITIA \r\n0001\r\n\r\n"a,""b"""\r\n+004');
  expect(result.errors).toEqual([]);
  expect(result.rows).toEqual([
    { row: 2, code: "0001" },
    { row: 4, code: 'a,"b"' },
    { row: 5, code: "+004" },
  ]);
});

it("menolak duplikat, formula, konten ekstra, kode kosong dan kontrol", async () => {
  const result = await csv(
    'kode_panitia\nAbC\n abc \n=3\n,x\n"a\nb"\nok\n' + "a".repeat(129),
  );
  expect(result.errors.map(({ row }) => row).sort()).toEqual([
    2, 4, 5, 5, 6, 9,
  ]);
  expect(result.duplicateCount).toBe(2);
  expect(result.rows.find(({ code }) => code === "ok")?.row).toBe(8);
});

it("menolak header salah, file rusak, ekstensi dan batas", async () => {
  expect((await csv("kode\nx")).errors[0].message).toMatch(/Header/);
  await expect(csv('kode_panitia\n"x')).rejects.toThrow(/rusak/);
  await expect(
    importSpreadsheet("kode.xlsx", new ArrayBuffer(20)),
  ).rejects.toThrow(/tidak dapat dibaca/);
  await expect(
    importSpreadsheet("kode.txt", new ArrayBuffer(20)),
  ).rejects.toThrow(/XLSX atau CSV/);
  await expect(
    importSpreadsheet("kode.csv", new ArrayBuffer(MAX_FILE_BYTES + 1)),
  ).rejects.toThrow(/5 MB/);
  const codes = Array.from({ length: MAX_CODES + 1 }, (_, i) => "a" + i);
  expect(
    (await csv("kode_panitia\n" + codes.slice(1).join("\n"))).rows,
  ).toHaveLength(MAX_CODES);
  expect(
    (await csv("kode_panitia\n" + codes.join("\n"))).errors[0].message,
  ).toMatch(/500/);
});

it("menggunakan sheet terlihat pertama dan menjaga format angka", async () => {
  const { utils, write } = await import("xlsx");
  const book = utils.book_new();
  utils.book_append_sheet(
    book,
    utils.aoa_to_sheet([["tersembunyi"]]),
    "Tersembunyi",
  );
  const sheet = utils.aoa_to_sheet([
    ["kode_panitia"],
    ["0001"],
    [],
    [23],
    [true],
    [new Date(2025, 2, 4)],
    [2],
    [3],
  ]);
  sheet.A4.z = "0000";
  sheet.A7.f = "1+1";
  sheet.A8 = { t: "e", v: 7 };
  utils.book_append_sheet(book, sheet, "Kode");
  utils.book_set_sheet_visibility(book, 0, 1);
  const bytes: ArrayBuffer = write(book, { type: "array", bookType: "xlsx" });
  const result = await importSpreadsheet("kode.xlsx", bytes);
  expect(result.sheet).toBe("Kode");
  expect(result.rows).toEqual([
    { row: 2, code: "0001" },
    { row: 4, code: "0023" },
  ]);
  expect(result.warnings.map(({ row }) => row)).toEqual([4]);
  expect(result.errors.map(({ row }) => row)).toEqual([5, 6, 7, 8]);
});

it.each(["csv", "xlsx"] as const)(
  "template %s bisa diimpor",
  async (format) => {
    const file = await createTemplate(format);
    const result = await importSpreadsheet(
      "template." + format,
      await file.arrayBuffer(),
    );
    expect(result.errors).toEqual([]);
    expect(result.rows).toHaveLength(3);
  },
);
