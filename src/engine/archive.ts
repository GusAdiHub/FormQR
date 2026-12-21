import JSZip from "jszip";
import type { BatchResult, QrFormat } from "./batch";

function csvCell(value: string) {
  const safe = /^[\s\u200b\ufeff]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(value)
    ? "'" + value
    : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export async function createArchive(results: BatchResult[], format: QrFormat) {
  if (!results.length || results.some(({ assets }) => !assets)) {
    throw new Error("ZIP hanya tersedia setelah semua QR lolos uji.");
  }
  const zip = new JSZip();
  const manifest = ["kode,url,nama_file"];
  for (const result of results) {
    const assets = result.assets;
    if (!assets) throw new Error("Hasil QR tidak tersedia.");
    const name = `${result.basename}.${format}`;
    zip.file(name, await assets[format].arrayBuffer());
    manifest.push([result.code, result.url, name].map(csvCell).join(","));
  }
  zip.file("manifest.csv", manifest.join("\r\n") + "\r\n");
  return zip.generateAsync({ type: "blob" });
}
