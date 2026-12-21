import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import type jsQR from "jsqr";

declare global {
  interface Window {
    jsQR: typeof jsQR;
  }
}
import JSZip from "jszip";

const base =
  "https://docs.google.com/forms/d/e/FIKTIF/viewform?usp=pp_url&entry.1=CONTOH&keep=1&keep=2#bagian";

async function upload(page: Page, contents: string) {
  await page.getByLabel("File daftar kode").setInputFiles({
    name: "kode.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(contents),
  });
}

async function getDownload(page: Page, button: Locator) {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    button.click(),
  ]);
  const path = await download.path();
  if (!path) throw new Error("Unduhan tidak tersedia.");
  return { name: download.suggestedFilename(), bytes: await readFile(path) };
}

async function decode(page: Page, bytes: Uint8Array, mime: string) {
  await page.addScriptTag({ path: "node_modules/jsqr/dist/jsQR.js" });
  return page.evaluate(
    async ({ url }) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0);
      const { data, width, height } = context.getImageData(
        0,
        0,
        canvas.width,
        canvas.height,
      );
      const decoder = window.jsQR;
      return decoder(data, width, height, { inversionAttempts: "dontInvert" })
        ?.data;
    },
    { url: `data:${mime};base64,${Buffer.from(bytes).toString("base64")}` },
  );
}

const requests = new WeakMap<Page, string[]>();

test.beforeEach(async ({ page }) => {
  const external: string[] = [];
  requests.set(page, external);
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== "127.0.0.1") {
      external.push(url.href);
      return route.abort();
    }
    return route.continue();
  });
  await page.goto("/");
});

test.afterEach(({ page }) => {
  expect(requests.get(page)).toEqual([]);
});

test("desktop, keyboard, dan ekspor tiga kode", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(
    page.getByText("Masukkan link dan daftar kode untuk melihat preview."),
  ).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Panduan penggunaan" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByText("Isi otomatis formulir", { exact: true }),
  ).toBeVisible();
  const steps = page.locator("#panduan ol").last().getByRole("listitem");
  await expect(steps).toHaveCount(3);
  await expect(steps.nth(1).locator("strong")).toHaveText(
    "Isi hanya kode panitia, tanpa nama panitia.",
  );
  await expect(page.getByText("Buat QR untuk setiap panitia")).toBeVisible();
  await page.locator("#panduan summary").click();
  await page.getByLabel("URL pre-filled").fill("https://forms.gle/contoh");
  await expect(
    page.getByText("Gunakan link pre-filled lengkap dari Google Forms."),
  ).toBeVisible();
  await page.getByLabel("URL pre-filled").fill(base);
  await upload(page, "kode_panitia\n0001\nA + B & café\n+123");
  await expect(page.getByText("3 kode valid")).toBeVisible();
  await page.getByRole("button", { name: "Buat 3 QR" }).click();
  await expect(page.getByRole("heading", { name: "Hasil (3)" })).toBeVisible();
  await expect(page.getByText("3 valid · 0 gagal")).toBeVisible();
  const trigger = page.getByRole("button", { name: "Lihat hasil 0001" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  const expected = new URL(base);
  expected.searchParams.set("entry.1", "0001");
  await expect(
    page.getByRole("textbox", { name: "URL Google Forms", exact: true }),
  ).toHaveValue(expected.href);
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();

  const formats = [
    ["PNG", "image/png"],
    ["SVG", "image/svg+xml"],
  ] as const;
  for (const [format, mime] of formats) {
    const file = await getDownload(
      page,
      page.getByRole("button", { name: `Unduh ${format} untuk 0001` }),
    );
    expect(file.name).toBe(`0001.${format.toLowerCase()}`);
    expect(await decode(page, file.bytes, mime)).toBe(expected.href);
  }
  await page.getByLabel("Format ZIP").selectOption("svg");
  const archive = await getDownload(
    page,
    page.getByRole("button", { name: "Unduh semua ZIP" }),
  );
  const zip = await JSZip.loadAsync(archive.bytes);
  expect(Object.keys(zip.files)).toHaveLength(4);
  expect(await zip.file("manifest.csv")?.async("string")).toContain("'+123");
  await page.getByLabel("Tampilkan kode di bawah QR").check();
  await expect(page.getByRole("heading", { name: "Hasil (3)" })).toHaveCount(0);
  await expect(page.getByText(/Input atau tampilan berubah/)).toBeVisible();
  const panel = await page.getByRole("complementary").boundingBox();
  const form = await page
    .getByRole("heading", { name: "1. Google Form" })
    .boundingBox();
  expect(panel!.x).toBeGreaterThan(form!.x + form!.width);
});

test("mobile, kesalahan input, logo transparan, teks XML dan unduhan gagal", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 850 });
  await page
    .getByLabel("URL pre-filled")
    .fill("https://docs.google.com/forms/d/X/viewform?entry.1=A");
  await upload(page, "kode_panitia\nAbc\nABC");
  await expect(page.getByText(/Kode duplikat pada baris 2, 3/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Buat QR", exact: true }),
  ).toBeDisabled();
  const logo = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 50;
    canvas.height = 30;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "green";
    context.fillRect(15, 10, 20, 10);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await upload(page, "kode_panitia\nabcdefghi");
  await page.getByLabel("Logo", { exact: true }).check();
  await page.getByLabel("Logo PNG atau JPEG, maksimal 2 MB").setInputFiles({
    name: "logo.png",
    mimeType: "image/png",
    buffer: Buffer.from(logo, "base64"),
  });
  await expect(
    page.getByRole("img", { name: "Logo yang diunggah" }),
  ).toBeVisible();
  await expect(page.getByText(/QR lolos uji decoder/)).toBeVisible();
  const thumbnail = page.getByRole("img", { name: "Logo yang diunggah" });
  expect(
    await thumbnail.evaluate((img: HTMLImageElement) => [
      img.naturalWidth,
      img.naturalHeight,
    ]),
  ).toEqual([20, 10]);
  await page.getByRole("slider").press("End");
  await expect(page.getByRole("slider")).toHaveValue("15");
  await expect(page.getByText(/QR lolos uji decoder/)).toBeVisible();
  await page.getByRole("button", { name: "Buat 1 QR" }).click();
  await expect(page.getByText("1 valid · 0 gagal")).toBeVisible();
  for (const [format, mime] of [
    ["PNG", "image/png"],
    ["SVG", "image/svg+xml"],
  ]) {
    const file = await getDownload(
      page,
      page.getByRole("button", { name: `Unduh ${format} untuk abcdefghi` }),
    );
    if (format === "SVG")
      expect(file.bytes.toString()).toContain("data:image/png;base64,");
    expect(await decode(page, file.bytes, mime)).toBe(
      "https://docs.google.com/forms/d/X/viewform?entry.1=abcdefghi",
    );
  }
  await page.getByLabel("Teks", { exact: true }).check();
  await page.getByLabel("Teks tengah").fill("<&");
  await expect(page.getByText(/QR lolos uji decoder/)).toBeVisible();
  await upload(page, "kode_panitia\nkode-panjang");
  await page.getByLabel("Sumber teks").selectOption("code");
  await page.getByRole("button", { name: "Buat 1 QR" }).click();
  await expect(page.getByText("0 valid · 1 gagal")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Unduh semua ZIP" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /Unduh PNG untuk/ }),
  ).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
});

test("batch 500, pencarian, dan paginasi", async ({ page }) => {
  const codes = Array.from({ length: 500 }, (_, i) => `kode-${i + 1}`);
  await page.getByLabel("URL pre-filled").fill(base);
  await upload(page, "kode_panitia\n" + codes.join("\n"));
  await page.getByRole("button", { name: "Buat 500 QR" }).click();
  await expect(page.getByText("500 valid · 0 gagal")).toBeVisible({
    timeout: 170_000,
  });
  await expect(page.getByRole("row")).toHaveCount(13);
  await page.getByRole("button", { name: "Halaman berikutnya" }).click();
  await expect(page.getByText("Halaman 2 dari 42")).toBeVisible();
  await page.getByLabel("Cari kode").fill("kode-500");
  await expect(page.getByRole("row")).toHaveCount(2);
  const file = await getDownload(
    page,
    page.getByRole("button", { name: "Unduh semua ZIP" }),
  );
  const zip = await JSZip.loadAsync(file.bytes);
  expect(Object.keys(zip.files)).toHaveLength(501);
});

test("XLSX, parameter pilihan, label dan teks per kode", async ({ page }) => {
  const template = await getDownload(
    page,
    page.getByRole("button", { name: "XLSX", exact: true }),
  );
  await page.getByLabel("File daftar kode").setInputFiles({
    name: template.name,
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: template.bytes,
  });
  await expect(page.getByText("3 kode valid")).toBeVisible();
  const link = "https://docs.google.com/forms/d/X/viewform?entry.1=A&entry.2=B";
  await page.getByLabel("URL pre-filled").fill(link);
  await expect(
    page.getByRole("button", { name: "Buat QR", exact: true }),
  ).toBeDisabled();
  await page.getByLabel("Parameter kode panitia").selectOption("entry.2");
  await page.getByLabel("Tampilkan kode di bawah QR").check();
  await page.getByLabel("Teks", { exact: true }).check();
  await page.getByLabel("Sumber teks").selectOption("code");
  await page.getByRole("button", { name: "Buat 3 QR" }).click();
  await expect(page.getByText("3 valid · 0 gagal")).toBeVisible();
  await page
    .getByLabel("URL pre-filled")
    .fill("https://docs.google.com/forms/d/X/viewform?entry.1=A");
  await upload(page, "kode_panitia\nA01\nB02\nC03");
  await page.getByRole("button", { name: "Buat 3 QR" }).click();
  await expect(page.getByText("3 valid · 0 gagal")).toBeVisible();
  const file = await getDownload(
    page,
    page.getByRole("button", { name: "Unduh SVG untuk B02" }),
  );
  expect(file.bytes.toString()).toContain('fill="#000000"');
  expect(file.bytes.toString()).toContain('fill="#ffffff"');
  expect(await decode(page, file.bytes, "image/svg+xml")).toBe(
    "https://docs.google.com/forms/d/X/viewform?entry.1=B02",
  );
});

test("preview memakai modul hitam dan latar putih tanpa pemilih warna", async ({
  page,
}) => {
  await expect(page.locator('input[type="color"]')).toHaveCount(0);
  await page.getByLabel("URL pre-filled").fill(base);
  await upload(page, "kode_panitia\n001");
  const preview = page.getByRole("complementary");
  await expect(preview.getByText(/lolos uji/)).toBeVisible();
  const fills = await preview
    .getByRole("img")
    .evaluate(async (img: HTMLImageElement) => {
      const source = await (await fetch(img.src)).text();
      const svg = new DOMParser().parseFromString(source, "image/svg+xml");
      return ["path", "rect"].map((tag) =>
        svg.querySelector(tag)?.getAttribute("fill"),
      );
    });
  expect(fills).toEqual(["#000000", "#ffffff"]);
});
