import QRCode from "qrcode";

export type Logo = { dataUrl: string };
export type Center =
  | { kind: "none" }
  | { kind: "logo"; logo: Logo | null; percent: number }
  | {
      kind: "text";
      useCode: boolean;
      text: string;
    };
export type QrStyle = {
  label: boolean;
  center: Center;
};

export const defaultStyle: QrStyle = {
  label: false,
  center: { kind: "none" },
};

const quiet = 4;
const invalidText = /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\ufffe\uffff]/u;

export function styleProblem(style: QrStyle) {
  if (style.center.kind === "logo" && !style.center.logo)
    return "Unggah logo PNG atau JPEG.";
  if (style.center.kind === "text" && !style.center.useCode) {
    const text = style.center.text.trim();
    if (
      !text ||
      Array.from(text).length > 8 ||
      invalidText.test(style.center.text)
    ) {
      return "Isi teks tengah satu baris, maksimal 8 karakter.";
    }
  }
  return "";
}

export function escapeXml(text: string) {
  return text.replace(/[\p{Cs}\ufffe\uffff]/gu, "\ufffd").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&apos;",
      })[char]!,
  );
}

function planPlate(
  matrix: ReturnType<typeof QRCode.create>["modules"],
  desired: number,
) {
  // Check every module touched by the plate, including partial edge modules.
  const middle = matrix.size / 2;
  let radius = (matrix.size * desired) / 200;
  const first = Math.floor(middle - radius);
  for (let y = first; y < matrix.size - first; y++) {
    for (let x = first; x < matrix.size - first; x++) {
      if (!matrix.isReserved(y, x)) continue;
      const distance = Math.max(
        Math.abs(x + 0.5 - middle),
        Math.abs(y + 0.5 - middle),
      );
      radius = Math.min(radius, distance - 0.5);
    }
  }
  if (radius >= 1.5) return { start: middle - radius, span: radius * 2 };
  return null;
}

export function planQr(url: string, code: string, style: QrStyle) {
  const problem = styleProblem(style);
  if (problem) throw new Error(problem);
  const center = style.center;
  const text =
    center.kind === "text" ? (center.useCode ? code : center.text.trim()) : "";
  if (Array.from(text).length > 8 || invalidText.test(text)) {
    throw new Error(
      "Kode terlalu panjang atau tidak sesuai untuk teks tengah. Pilih mode lain.",
    );
  }

  let symbol;
  try {
    symbol = QRCode.create(url, { errorCorrectionLevel: "H" });
  } catch {
    throw new Error("URL terlalu panjang untuk dibuat menjadi QR.");
  }

  let plate = null;
  if (center.kind !== "none") {
    const percent =
      center.kind === "logo" ? Math.max(10, Math.min(15, center.percent)) : 10;
    // A central alignment pattern can block even the smallest plate.
    // Larger QR versions use different alignment grids. Version 40 is the last.
    plate = planPlate(symbol.modules, percent);
    while (!plate && symbol.version < 40) {
      symbol = QRCode.create(url, {
        errorCorrectionLevel: "H",
        version: symbol.version + 1,
      });
      plate = planPlate(symbol.modules, percent);
    }
    if (!plate)
      throw new Error("Tidak ada ruang aman di tengah QR. Pilih Tanpa isi.");
  }
  const matrix = symbol.modules;
  const modules = matrix.size + 2 * quiet;
  const scale = Math.ceil(1024 / modules);
  const side = modules * scale;
  let path = "";
  for (let y = 0; y < matrix.size; y++) {
    let x = 0;
    while (x < matrix.size) {
      if (!matrix.get(y, x)) {
        x++;
        continue;
      }
      const start = x;
      while (x < matrix.size && matrix.get(y, x)) x++;
      const width = x - start;
      path += `M${start + quiet} ${y + quiet}h${width}v1h-${width}z`;
    }
  }

  return { path, modules, scale, side, plate, text };
}

type MeasureText = (text: string, fontSize: number, weight: number) => number;

export function qrSvg(
  plan: ReturnType<typeof planQr>,
  code: string,
  style: QrStyle,
  measure: MeasureText,
) {
  const { path, modules, scale, side, plate, text } = plan;
  const labelHeight = style.label ? 6 : 0;
  const height = side + labelHeight * scale;

  function textElement(
    value: string,
    middle: number,
    maxWidth: number,
    initialSize: number,
    weight: number,
  ) {
    const width = measure(value, initialSize, weight);
    const size = initialSize * Math.min(1, maxWidth / (width || 1));
    return `<text x="${modules / 2}" y="${middle}" text-anchor="middle" dominant-baseline="central" xml:space="preserve" fill="#000000" font-family="sans-serif" font-size="${size}" font-weight="${weight}">${escapeXml(value)}</text>`;
  }

  let overlay = "";
  if (plate) {
    const start = plate.start + quiet;
    const logo = style.center.kind === "logo" ? style.center.logo : null;
    const padding = logo ? 0.2 : 0.5;
    const interior = plate.span - 2 * padding;
    const content = logo
      ? `<image href="${escapeXml(logo.dataUrl)}" x="${start + padding}" y="${start + padding}" width="${interior}" height="${interior}" preserveAspectRatio="xMidYMid meet"/>`
      : textElement(text, modules / 2, interior, interior * 0.82, 700);
    overlay = `<defs><clipPath id="plate"><rect x="${start}" y="${start}" width="${plate.span}" height="${plate.span}"/></clipPath></defs><rect x="${start}" y="${start}" width="${plate.span}" height="${plate.span}" fill="#ffffff"/><g clip-path="url(#plate)">${content}</g>`;
  }

  const label = style.label
    ? textElement(code, modules + 2.5, modules - 2 * quiet, 3, 600)
    : "";
  return {
    width: side,
    height,
    source: `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${height}" viewBox="0 0 ${modules} ${modules + labelHeight}"><rect width="100%" height="100%" fill="#ffffff"/><path d="${path}" fill="#000000" shape-rendering="crispEdges"/>${overlay}${label}</svg>`,
  };
}
