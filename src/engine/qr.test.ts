import QRCode from "qrcode";
import { expect, it } from "vitest";
import { defaultStyle, planQr, qrSvg } from "./qr";
import type { QrStyle } from "./qr";

const url = "https://docs.google.com/forms/d/e/Form_id/viewform?entry.1=0001";

it.each([0, 60, 120, 500, 900])(
  "menggunakan modul utuh dan quiet zone 4 pada URL dengan tambahan %d karakter",
  (extra) => {
    const payload = url + "a".repeat(extra);
    const matrix = QRCode.create(payload, {
      errorCorrectionLevel: "H",
    }).modules;
    const plan = planQr(payload, "0001", defaultStyle);
    expect(plan.modules).toBe(matrix.size + 8);
    expect(plan.side).toBeGreaterThanOrEqual(1024);
    expect(plan.side % plan.modules).toBe(0);
    expect(plan.path.startsWith("M4 4")).toBe(true);
  },
);

it("SVG mengamankan teks XML dengan label di bawah quiet zone", () => {
  const code = "A<&\"'";
  const style: QrStyle = { ...defaultStyle, label: true };
  const plan = planQr(url, code, style);
  const svg = qrSvg(plan, code, style, () => 10);
  expect(svg.source).toContain("A&lt;&amp;&quot;&apos;");
  expect(svg.height - svg.width).toBe(6 * plan.scale);
});

it("melindungi semua modul fungsi dan membatasi pelat logo", () => {
  const style: QrStyle = {
    ...defaultStyle,
    center: {
      kind: "logo",
      percent: 15,
      logo: { dataUrl: "data:image/png;base64,AAAA" },
    },
  };
  const shortUrl = "https://docs.google.com/forms/d/X/viewform?entry.1=A";
  const plan = planQr(shortUrl, "AB", style);
  const matrix = QRCode.create(shortUrl, { errorCorrectionLevel: "H" }).modules;
  const plate = plan.plate!;
  expect(plate.span / matrix.size).toBeCloseTo(0.15);
  for (let y = Math.floor(plate.start); y < plate.start + plate.span; y++) {
    for (let x = Math.floor(plate.start); x < plate.start + plate.span; x++) {
      expect(matrix.isReserved(y, x)).toBeFalsy();
    }
  }
  expect(qrSvg(plan, "AB", style, () => 10).source).toContain(
    'preserveAspectRatio="xMidYMid meet"',
  );
});

it("menolak kontrol dan kode panjang pada mode teks", () => {
  const style: QrStyle = {
    ...defaultStyle,
    center: { kind: "text", useCode: true, text: "" },
  };
  expect(() => planQr(url, "kode-panjang", style)).toThrow(/mode lain/);
  expect(() => planQr(url, "a\nb", style)).toThrow(/mode lain/);
});

it("memilih matriks aman jika alignment pattern tepat di tengah", () => {
  const payload =
    "https://docs.google.com/forms/d/X/viewform?entry.1=abcdefghi";
  const matrix = QRCode.create(payload, { errorCorrectionLevel: "H" }).modules;
  expect(matrix.size).toBe(45);
  expect(matrix.isReserved(22, 22)).toBeTruthy();
  const style: QrStyle = {
    ...defaultStyle,
    center: { kind: "text", useCode: true, text: "" },
  };
  const plan = planQr(payload, "AB", style);
  const activeSize = plan.modules - 8;
  expect(activeSize).toBeGreaterThan(matrix.size);
  const larger = QRCode.create(payload, {
    errorCorrectionLevel: "H",
    version: (activeSize - 17) / 4,
  }).modules;
  const { start, span } = plan.plate!;
  expect(start * 2 + span).toBe(larger.size);
  expect(span / larger.size).toBeLessThanOrEqual(0.1);
  for (let row = Math.floor(start); row < start + span; row++) {
    for (let col = Math.floor(start); col < start + span; col++) {
      expect(larger.isReserved(row, col)).toBeFalsy();
    }
  }
  expect(planQr(payload, "AB", defaultStyle).plate).toBeNull();
});
