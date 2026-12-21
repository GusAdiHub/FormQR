import JSZip from "jszip";
import { expect, it } from "vitest";
import type { BatchResult } from "./batch";
import { createArchive } from "./archive";

const row: BatchResult = {
  row: 2,
  code: '+123 "a"',
  url: "https://docs.google.com/forms/d/a/viewform?entry.1=%2B123",
  basename: "_123_a_",
  assets: { png: new Blob(["png-asset"]), svg: new Blob(["svg-asset"]) },
};

it.each(["svg", "png"] as const)(
  "ZIP %s berisi gambar dan manifest aman",
  async (format) => {
    const blob = await createArchive([row], format);
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    expect(Object.keys(zip.files)).toEqual([
      `_123_a_.${format}`,
      "manifest.csv",
    ]);
    expect(await zip.file(`_123_a_.${format}`)?.async("string")).toBe(
      `${format}-asset`,
    );
    expect(await zip.file("manifest.csv")?.async("string")).toBe(
      `kode,url,nama_file\r\n"'+123 ""a""","${row.url}","_123_a_.${format}"\r\n`,
    );
  },
);

it("memblokir ZIP kosong atau berisi hasil gagal", async () => {
  await expect(createArchive([], "png")).rejects.toThrow(/semua QR/);
  await expect(
    createArchive(
      [row, { row: 3, code: "B", basename: "B", url: row.url, error: "Gagal" }],
      "png",
    ),
  ).rejects.toThrow(/semua QR/);
});
