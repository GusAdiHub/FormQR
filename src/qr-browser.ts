import jsQR from "jsqr";
import { planQr, qrSvg } from "./engine/qr";
import type { Logo, QrStyle } from "./engine/qr";

export type QrAssets = { png: Blob; svg: Blob };
export const scanFailure =
  "Uji decoder gagal. Kurangi isi tengah atau pilih Tanpa isi.";

function makeCanvas() {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Browser tidak mendukung pembuatan QR.");
  return { canvas, context };
}

async function imageFrom(blob: Blob) {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function prepareQr(url: string, code: string, style: QrStyle) {
  const plan = planQr(url, code, style);
  const { context } = makeCanvas();
  const { width, height, source } = qrSvg(
    plan,
    code,
    style,
    (text, size, weight) => {
      context.font = `${weight} ${size * 100}px sans-serif`;
      return context.measureText(text).width / 100;
    },
  );
  const svg = new Blob([source], { type: "image/svg+xml" });
  return { url, svg, width, height };
}

export function renderQr(url: string, code: string, style: QrStyle) {
  return verifyQr(prepareQr(url, code, style));
}

export async function verifyQr({
  url,
  svg,
  width,
  height,
}: ReturnType<typeof prepareQr>): Promise<QrAssets> {
  const { canvas, context } = makeCanvas();
  try {
    canvas.width = width;
    canvas.height = height;

    async function drawAndCheck(blob: Blob) {
      const image = await imageFrom(blob);
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, width, height);
      const decoded = jsQR(pixels.data, width, height, {
        inversionAttempts: "dontInvert",
      });
      if (decoded?.data !== url) throw new Error(scanFailure);
    }

    await drawAndCheck(svg);
    const png = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) =>
          blob ? resolve(blob) : reject(new Error("PNG gagal dibuat.")),
        "image/png",
      ),
    );
    context.clearRect(0, 0, width, height);
    await drawAndCheck(png);
    return { png, svg };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function loadLogo(file: File): Promise<Logo> {
  if (file.size > 2 * 1024 * 1024)
    throw new Error("Ukuran logo maksimal 2 MB.");
  const signature = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const png = signature.join() === "137,80,78,71,13,10,26,10";
  const jpeg =
    signature[0] === 255 && signature[1] === 216 && signature[2] === 255;
  if (!png && !jpeg) throw new Error("Pilih gambar PNG atau JPEG.");
  const image = await imageFrom(
    new Blob([file], { type: png ? "image/png" : "image/jpeg" }),
  ).catch(() => {
    throw new Error("Logo tidak dapat dibaca. Periksa file PNG atau JPEG.");
  });
  const { canvas, context } = makeCanvas();
  const ratio = Math.min(
    1,
    512 / Math.max(image.naturalWidth, image.naturalHeight),
  );
  canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  if (png) {
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    let left = canvas.width;
    let top = canvas.height;
    let right = -1;
    let bottom = -1;
    for (let y = 0; y < pixels.height; y++) {
      for (let x = 0; x < pixels.width; x++) {
        if (!pixels.data[(y * pixels.width + x) * 4 + 3]) continue;
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
    if (right < 0)
      throw new Error("Logo sepenuhnya transparan. Pilih gambar lain.");
    canvas.width = right - left + 1;
    canvas.height = bottom - top + 1;
    context.putImageData(pixels, -left, -top);
  }
  const logo = { dataUrl: canvas.toDataURL("image/png") };
  canvas.width = 0;
  canvas.height = 0;
  return logo;
}
