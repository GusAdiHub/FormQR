import { useLayoutEffect, useState } from "react";

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function useBlobUrl(blob: Blob | undefined) {
  const [asset, setAsset] = useState<{ blob: Blob; url: string }>();
  useLayoutEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    setAsset({ blob, url });
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return asset?.blob === blob ? asset?.url : undefined;
}

export function messageOf(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}
