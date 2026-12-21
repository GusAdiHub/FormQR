import { useEffect, useMemo, useRef, useState } from "react";
import { LinkHelp, Section, StyleControls, Upload } from "./Controls";
import { QrImage, Results } from "./Results";
import { messageOf } from "./browser-files";
import { generateBatch } from "./engine/batch";
import type { BatchResult } from "./engine/batch";
import { buildFormUrl, parseFormUrl } from "./engine/form-url";
import { defaultStyle, styleProblem } from "./engine/qr";
import type { QrStyle } from "./engine/qr";
import { importSpreadsheet, MAX_FILE_BYTES } from "./engine/spreadsheet";
import type { ImportResult } from "./engine/spreadsheet";
import { loadLogo, prepareQr, renderQr, verifyQr } from "./qr-browser";
import type { QrAssets } from "./qr-browser";

type FileInput = {
  name: string;
  pending: boolean;
  error: string;
  data: ImportResult | null;
};
const emptyFile: FileInput = {
  name: "",
  pending: false,
  error: "",
  data: null,
};
type Preview =
  | { assets: QrAssets; error?: never }
  | { assets?: never; error: string };
type Batch = {
  running: boolean;
  done: number;
  total: number;
  results: BatchResult[];
  note: string;
};
const noBatch: Batch = {
  running: false,
  done: 0,
  total: 0,
  results: [],
  note: "",
};

export function App() {
  const [link, setLink] = useState("");
  const [parameter, setParameter] = useState("");
  const [file, setFile] = useState<FileInput>(emptyFile);
  const [style, setStyle] = useState<QrStyle>(defaultStyle);
  const [logoPending, setLogoPending] = useState(false);
  const [logoError, setLogoError] = useState("");
  const [batch, setBatch] = useState<Batch>(noBatch);
  const guide = useRef<HTMLDetailsElement>(null);
  const uploadVersion = useRef(0);
  const logoVersion = useRef(0);
  const batchController = useRef<AbortController | null>(null);

  const parsed = useMemo(() => {
    if (!link.trim()) return {};
    try {
      return { form: parseFormUrl(link) };
    } catch (error) {
      return { problem: messageOf(error, "Link tidak valid.") };
    }
  }, [link]);
  const target =
    parsed.form?.candidates.length === 1
      ? parsed.form.candidates[0].name
      : parameter;
  const candidate = parsed.form?.candidates.find(({ name }) => name === target);
  const problem = styleProblem(style);
  const codes = file.data?.validRows;
  const sample = codes?.[0];
  const previewUrl =
    parsed.form && candidate && !candidate.problem && sample
      ? buildFormUrl(parsed.form, candidate.name, sample.code)
      : "";
  const previewRequest = useMemo(() => {
    if (!previewUrl || !sample) return;
    try {
      return { draft: prepareQr(previewUrl, sample.code, style) };
    } catch (error) {
      return { error: messageOf(error, "Preview QR gagal dibuat.") };
    }
  }, [previewUrl, sample?.code, style]);
  const [checked, setChecked] = useState<{
    request: typeof previewRequest;
    result: Preview;
  }>();
  const preview =
    checked && checked.request === previewRequest ? checked.result : undefined;

  useEffect(() => {
    if (!previewRequest?.draft || problem || logoPending) return;
    let canceled = false;
    const { draft } = previewRequest;
    const delay = window.setTimeout(async () => {
      try {
        const assets = await verifyQr(draft);
        if (!canceled)
          setChecked({ request: previewRequest, result: { assets } });
      } catch (error) {
        if (!canceled)
          setChecked({
            request: previewRequest,
            result: { error: messageOf(error, "Preview QR gagal dibuat.") },
          });
      }
    }, 180);
    return () => {
      canceled = true;
      window.clearTimeout(delay);
    };
  }, [previewRequest, problem, logoPending]);

  function invalidateBatch() {
    batchController.current?.abort();
    batchController.current = null;
    setBatch((previous) =>
      previous.running || previous.results.length
        ? {
            ...noBatch,
            note: "Input atau tampilan berubah. Buat ulang QR untuk mengekspor hasil.",
          }
        : { ...noBatch, note: previous.note },
    );
  }

  async function chooseFile(selected: File) {
    invalidateBatch();
    const version = ++uploadVersion.current;
    setFile({ name: selected.name, pending: true, error: "", data: null });
    try {
      if (selected.size > MAX_FILE_BYTES)
        throw new Error("Ukuran file maksimal 5 MB.");
      const bytes = await selected.arrayBuffer();
      if (version !== uploadVersion.current) return;
      const data = await importSpreadsheet(selected.name, bytes);
      if (version === uploadVersion.current) {
        setFile({ name: selected.name, pending: false, error: "", data });
      }
    } catch (error) {
      if (version === uploadVersion.current) {
        setFile({
          name: selected.name,
          pending: false,
          error: messageOf(error, "File tidak dapat dibaca."),
          data: null,
        });
      }
    }
  }

  function updateStyle(next: QrStyle) {
    invalidateBatch();
    if (
      next.center.kind !== "logo" ||
      style.center.kind !== "logo" ||
      next.center.logo !== style.center.logo
    ) {
      logoVersion.current++;
      setLogoPending(false);
      setLogoError("");
    }
    setStyle(next);
  }

  async function chooseLogo(selected: File) {
    if (style.center.kind !== "logo") return;
    invalidateBatch();
    const version = ++logoVersion.current;
    setLogoPending(true);
    setLogoError("");
    setStyle((previous) =>
      previous.center.kind === "logo"
        ? { ...previous, center: { ...previous.center, logo: null } }
        : previous,
    );
    try {
      const logo = await loadLogo(selected);
      if (version !== logoVersion.current) return;
      setStyle((previous) =>
        previous.center.kind === "logo"
          ? { ...previous, center: { ...previous.center, logo } }
          : previous,
      );
    } catch (error) {
      if (version === logoVersion.current)
        setLogoError(messageOf(error, "Logo tidak dapat dibaca."));
    } finally {
      if (version === logoVersion.current) setLogoPending(false);
    }
  }

  const canGenerate = Boolean(
    candidate &&
    !candidate.problem &&
    codes?.length &&
    !file.data?.errors.length &&
    !problem &&
    !logoPending,
  );

  async function generate() {
    if (!canGenerate || !parsed.form || !candidate || !codes) return;
    const form = parsed.form;
    batchController.current?.abort();
    const controller = new AbortController();
    batchController.current = controller;
    setBatch({ ...noBatch, running: true, total: codes.length });
    try {
      const results = await generateBatch(
        codes,
        (code) => buildFormUrl(form, candidate.name, code),
        (url, code) =>
          code === sample?.code && preview?.assets
            ? Promise.resolve(preview.assets)
            : renderQr(url, code, style),
        controller.signal,
        (done) => setBatch((previous) => ({ ...previous, done })),
      );
      setBatch({ ...noBatch, results });
    } catch (error) {
      if (!controller.signal.aborted)
        setBatch({
          ...noBatch,
          note: messageOf(error, "Batch gagal dibuat. Coba lagi."),
        });
    }
  }

  return (
    <>
      <header className="site-header">
        <div className="wrap header-content">
          <div className="brand">
            <span className="brand-icon" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
            FormQR
          </div>
          <a
            className="text-button"
            href="#panduan"
            onClick={() => {
              if (guide.current) guide.current.open = true;
            }}
          >
            Panduan penggunaan
          </a>
        </div>
      </header>
      <main className="wrap main">
        <div className="intro">
          <h1>Buat QR Google Form secara massal</h1>
          <p className="muted">Satu form, satu QR untuk setiap kode.</p>
        </div>
        <div className="workspace-grid">
          <div className="panel input-panel">
            <Section number={1} title="Google Form">
              <label className="field">
                URL pre-filled
                <input
                  type="url"
                  value={link}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="https://docs.google.com/forms/…"
                  aria-invalid={Boolean(parsed.problem)}
                  aria-describedby="url-message"
                  onChange={(event) => {
                    invalidateBatch();
                    setLink(event.target.value);
                    setParameter("");
                  }}
                />
              </label>
              <p
                id="url-message"
                className={parsed.problem ? "error" : "muted"}
              >
                {parsed.problem ||
                  "Tempel link lengkap yang sudah berisi kode contoh."}
              </p>
              {parsed.form && (
                <>
                  <label className="field">
                    Parameter kode panitia
                    <select
                      value={target}
                      onChange={(event) => {
                        invalidateBatch();
                        setParameter(event.target.value);
                      }}
                      aria-describedby="parameter-info"
                    >
                      {parsed.form.candidates.length > 1 && (
                        <option value="">Pilih parameter</option>
                      )}
                      {parsed.form.candidates.map(({ name, values }) => (
                        <option key={name} value={name}>
                          {name} · {values.join(" / ") || "(kosong)"}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p
                    id="parameter-info"
                    className={candidate?.problem ? "error" : "muted"}
                  >
                    {candidate?.problem ||
                      (candidate ? (
                        <>
                          Nilai contoh <strong>{candidate.values[0]}</strong>
                        </>
                      ) : (
                        "Cocokkan nilai contoh dengan pertanyaan kode panitia."
                      ))}
                  </p>
                </>
              )}
              <details id="panduan" ref={guide}>
                <summary>Cara mendapatkan link dan membuat QR</summary>
                <LinkHelp />
              </details>
            </Section>
            <Section number={2} title="Daftar kode">
              <Upload
                fileName={file.name}
                pending={file.pending}
                error={file.error}
                data={file.data}
                onFile={(selected) => void chooseFile(selected)}
                onRemove={() => {
                  uploadVersion.current++;
                  invalidateBatch();
                  setFile(emptyFile);
                }}
              />
            </Section>
            <Section number={3} title="Tampilan QR">
              <StyleControls
                style={style}
                problem={logoPending ? "" : problem}
                logoPending={logoPending}
                logoError={logoError}
                onChange={updateStyle}
                onLogo={(selected) => void chooseLogo(selected)}
                onReset={() => updateStyle(defaultStyle)}
              />
              <div className="actions generate-actions">
                <button
                  className="primary"
                  type="button"
                  disabled={!canGenerate || batch.running}
                  onClick={() => void generate()}
                >
                  {batch.running
                    ? "Membuat QR…"
                    : batch.results.some(({ error }) => error)
                      ? "Buat ulang QR"
                      : canGenerate
                        ? `Buat ${codes?.length} QR`
                        : "Buat QR"}
                </button>
                {batch.running && (
                  <button
                    type="button"
                    onClick={() => {
                      batchController.current?.abort();
                      setBatch({
                        ...noBatch,
                        note: "Pembuatan QR dibatalkan. Buat QR untuk mencoba lagi.",
                      });
                    }}
                  >
                    Batalkan
                  </button>
                )}
              </div>
              {batch.running && (
                <div className="stack gap-2">
                  <progress
                    value={batch.done}
                    max={batch.total}
                    aria-label="Progres pembuatan QR"
                  />
                  <p role="status">
                    {batch.done} dari {batch.total} QR selesai
                  </p>
                </div>
              )}
              {batch.note && (
                <p role="status" className="muted">
                  {batch.note}
                </p>
              )}
            </Section>
          </div>
          <aside
            className="panel preview-panel"
            aria-labelledby="preview-heading"
          >
            <h2 id="preview-heading">Preview QR</h2>
            <div className="preview-area">
              {previewRequest?.draft && sample ? (
                <QrImage blob={previewRequest.draft.svg} code={sample.code} />
              ) : (
                <p className="muted">
                  {!previewUrl
                    ? "Masukkan link dan daftar kode untuk melihat preview."
                    : logoPending
                      ? "Memproses logo…"
                      : previewRequest?.error
                        ? "Preview tidak tersedia."
                        : "Menguji gambar QR…"}
                </p>
              )}
            </div>
            {sample && previewUrl && (
              <p className="preview-code">{sample.code}</p>
            )}
            <div className="preview-status" role="status">
              {previewRequest?.draft && !preview && !problem && (
                <p className="muted">Menguji gambar QR…</p>
              )}
              {(problem || previewRequest?.error) &&
                previewUrl &&
                !logoPending && (
                  <p className="error">{problem || previewRequest?.error}</p>
                )}
              {preview?.error && <p className="error">{preview.error}</p>}
              {preview?.assets && (
                <p className="success">
                  QR lolos uji decoder. Coba pindai sampel dengan HP sebelum
                  dibagikan.
                </p>
              )}
            </div>
            {previewUrl && (
              <a
                className="button"
                href={previewUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Buka form
              </a>
            )}
            <p className="muted preview-note">
              QR membuka Google Form secara langsung. Kode otomatis terisi,
              tetapi masih bisa diubah di Google Forms.
            </p>
          </aside>
        </div>
        {batch.results.length > 0 && batchController.current && (
          <Results
            results={batch.results}
            signal={batchController.current.signal}
          />
        )}
      </main>
    </>
  );
}
