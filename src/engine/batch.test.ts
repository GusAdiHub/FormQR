import { expect, it } from "vitest";
import { fileBasenames, generateBatch } from "./batch";

it("menangani benturan, nama terlarang, dan traversal", () => {
  const codes = ["../", "A&b", "a+b", "a_b-5", "a/b", "NUL.csv", "CON", "."];
  expect(fileBasenames(codes.map((code, i) => ({ code, row: i + 1 })))).toEqual(
    ["_", "A_b", "a_b-3", "a_b-5", "a_b-5-2", "_NUL.csv", "_CON", "kode"],
  );
});

it("memproses 500 kode secara berurutan dengan progres aktual dan kegagalan per baris", async () => {
  const assets = { png: new Blob(["png"]), svg: new Blob(["svg"]) };
  const rows = Array.from({ length: 500 }, (_, i) => ({
    row: i + 2,
    code: "kode" + i,
  }));
  let active = 0;
  const progress: number[] = [];
  const result = await generateBatch(
    rows,
    (code) => `https://test.invalid/?kode=${code}`,
    async (_, code) => {
      expect(++active).toBe(1);
      await Promise.resolve();
      active--;
      if (code === "kode3") throw new Error("Gagal dipindai");
      return assets;
    },
    new AbortController().signal,
    (done) => progress.push(done),
  );
  expect(progress).toEqual(rows.map((_, i) => i + 1));
  expect(result[3]).toMatchObject({ code: "kode3", error: "Gagal dipindai" });
  expect(result[3].assets).toBeUndefined();
  expect(result[499].assets).toBe(assets);
});

it("membuang hasil jika konfigurasi berubah saat render berjalan", async () => {
  const controller = new AbortController();
  await expect(
    generateBatch(
      [{ row: 2, code: "A" }],
      (code) => code,
      async () => {
        controller.abort();
        return { png: new Blob(), svg: new Blob() };
      },
      controller.signal,
      () => {
        throw new Error("Progres lama tidak boleh tampil");
      },
    ),
  ).rejects.toMatchObject({ name: "AbortError" });
});
