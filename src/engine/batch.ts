import type { CodeRow } from "./spreadsheet";

export type QrFormat = "png" | "svg";
type QrAssets = Record<QrFormat, Blob>;

type ResultBase = CodeRow & { url: string; basename: string };
export type BatchResult = ResultBase &
  ({ assets: QrAssets; error?: never } | { error: string; assets?: never });

export function fileBasenames(rows: CodeRow[]) {
  const used = new Set<string>();
  return rows.map(({ code, row }) => {
    let base = code
      .replace(/[^a-z0-9_.-]+/gi, "_")
      .replace(/^\.+|\.+$/g, "")
      .slice(0, 120);
    if (!base || /^\.+$/.test(base)) base = "kode";
    if (/^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(base))
      base = "_" + base;
    let name = base;
    let suffix = 1;
    while (used.has(name.toLowerCase())) {
      name = `${base}-${row}${suffix > 1 ? "-" + suffix : ""}`;
      suffix++;
    }
    used.add(name.toLowerCase());
    return name;
  });
}

export async function generateBatch(
  rows: CodeRow[],
  getUrl: (code: string) => string,
  render: (url: string, code: string) => Promise<QrAssets>,
  signal: AbortSignal,
  onProgress: (done: number) => void,
) {
  const names = fileBasenames(rows);
  const results: BatchResult[] = [];
  for (const [index, row] of rows.entries()) {
    signal.throwIfAborted();
    const url = getUrl(row.code);
    const entry = { ...row, url, basename: names[index] };
    let result: BatchResult;
    try {
      result = { ...entry, assets: await render(url, row.code) };
    } catch (error) {
      result = {
        ...entry,
        error: error instanceof Error ? error.message : "QR gagal dibuat.",
      };
    }
    signal.throwIfAborted();
    results.push(result);
    onProgress(results.length);
    // Allow rendering updates and cancellation between QR codes.
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
  signal.throwIfAborted();
  return results;
}
