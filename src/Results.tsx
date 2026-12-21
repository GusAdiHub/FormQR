import { useRef, useState } from "react";
import { createArchive } from "./engine/archive";
import type { BatchResult, QrFormat } from "./engine/batch";
import { download, messageOf, useBlobUrl } from "./browser-files";

const pageSize = 12;

export function QrImage({
  blob,
  code,
  className,
}: {
  blob: Blob;
  code: string;
  className?: string;
}) {
  const src = useBlobUrl(blob);
  return src ? (
    <img className={className} src={src} alt={`QR untuk ${code}`} />
  ) : null;
}

export function Results({
  results,
  signal,
}: {
  results: BatchResult[];
  signal: AbortSignal;
}) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [format, setFormat] = useState<QrFormat>("png");
  const [archiving, setArchiving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [selected, setSelected] = useState<BatchResult | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const failed = results.filter(({ error }) => error).length;
  const matches = results.filter(({ code }) =>
    code.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const pages = Math.max(1, Math.ceil(matches.length / pageSize));
  const visible = matches.slice((page - 1) * pageSize, page * pageSize);

  async function saveArchive() {
    setArchiving(true);
    setFeedback("");
    try {
      const archive = await createArchive(results, format);
      if (!signal.aborted) download(archive, `formqr-${format}.zip`);
    } catch (error) {
      if (!signal.aborted) setFeedback(messageOf(error, "ZIP gagal dibuat."));
    } finally {
      if (!signal.aborted) setArchiving(false);
    }
  }

  async function copyLink(item: BatchResult) {
    try {
      await navigator.clipboard.writeText(item.url);
      if (!signal.aborted) setFeedback(`Link ${item.code} disalin.`);
    } catch {
      if (!signal.aborted)
        setFeedback(
          "Tidak dapat menyalin otomatis. Buka pratinjau untuk memilih URL.",
        );
    }
  }

  return (
    <section className="panel results" aria-labelledby="results-heading">
      <div className="result-heading">
        <div>
          <h2 id="results-heading">Hasil ({results.length})</h2>
          <p className="muted">
            {results.length - failed} valid · {failed} gagal
          </p>
        </div>
        {failed === 0 && (
          <div className="actions archive-tools">
            <label htmlFor="archive-format">Format ZIP</label>
            <select
              id="archive-format"
              value={format}
              disabled={archiving}
              onChange={(event) =>
                setFormat(event.target.value === "svg" ? "svg" : "png")
              }
            >
              <option value="png">PNG</option>
              <option value="svg">SVG</option>
            </select>
            <button
              type="button"
              className="primary"
              disabled={archiving}
              onClick={() => void saveArchive()}
            >
              {archiving ? "Menyiapkan ZIP…" : "Unduh semua ZIP"}
            </button>
          </div>
        )}
      </div>
      <div className="result-toolbar">
        <label className="field search">
          Cari kode{" "}
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
          />
        </label>
        <div className="actions pagination" aria-label="Paginasi hasil">
          <button
            type="button"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
            aria-label="Halaman sebelumnya"
          >
            ‹
          </button>
          <span>
            Halaman {page} dari {pages}
          </span>
          <button
            type="button"
            disabled={page === pages}
            onClick={() => setPage(page + 1)}
            aria-label="Halaman berikutnya"
          >
            ›
          </button>
        </div>
      </div>
      <p role="status" className="result-feedback">
        {feedback}
      </p>
      {visible.length ? (
        <table>
          <thead>
            <tr>
              <th scope="col">Kode</th>
              <th scope="col">Preview</th>
              <th scope="col">Status</th>
              <th scope="col">Tindakan</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((item) => (
              <tr key={item.row}>
                <th scope="row">
                  {item.code}
                  <span className="row-number">Baris {item.row}</span>
                </th>
                <td className="result-preview">
                  <button
                    type="button"
                    className={item.assets ? "qr-mini" : "text-button"}
                    aria-label={`Lihat hasil ${item.code}`}
                    onClick={(event) => {
                      opener.current = event.currentTarget;
                      setSelected(item);
                      dialog.current?.showModal();
                    }}
                  >
                    {item.assets ? (
                      <QrImage blob={item.assets.png} code={item.code} />
                    ) : (
                      "Lihat URL"
                    )}
                  </button>
                </td>
                <td
                  className={
                    item.error ? "error result-status" : "success result-status"
                  }
                >
                  {item.error ? `Gagal · ${item.error}` : "Valid"}
                </td>
                <td className="result-actions">
                  <div className="actions">
                    <button type="button" onClick={() => void copyLink(item)}>
                      Salin link
                    </button>
                    {item.assets &&
                      (["png", "svg"] as const).map((kind) => (
                        <button
                          type="button"
                          key={kind}
                          aria-label={`Unduh ${kind.toUpperCase()} untuk ${item.code}`}
                          onClick={() => {
                            if (item.assets && !signal.aborted)
                              download(
                                item.assets[kind],
                                `${item.basename}.${kind}`,
                              );
                          }}
                        >
                          {kind.toUpperCase()}
                        </button>
                      ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="muted">Tidak ada kode yang cocok.</p>
      )}
      <dialog
        ref={dialog}
        aria-labelledby="dialog-heading"
        onClose={() => {
          setSelected(null);
          opener.current?.focus();
          opener.current = null;
        }}
      >
        <div className="dialog-header">
          <h2 id="dialog-heading">{selected?.code}</h2>
          <button type="button" onClick={() => dialog.current?.close()}>
            Tutup
          </button>
        </div>
        {selected?.assets && (
          <QrImage
            blob={selected.assets.png}
            code={selected.code}
            className="dialog-image"
          />
        )}
        {selected?.error && <p className="error">{selected.error}</p>}
        {selected && (
          <label className="field">
            URL Google Forms <textarea readOnly value={selected.url} rows={3} />
          </label>
        )}
      </dialog>
    </section>
  );
}
