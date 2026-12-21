import { useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Center, QrStyle } from "./engine/qr";
import type { ImportResult } from "./engine/spreadsheet";
import { createTemplate } from "./engine/spreadsheet";
import { download, messageOf } from "./browser-files";

export function Section({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="step" aria-labelledby={`step-${number}`}>
      <h2 id={`step-${number}`}>
        <span>{number}.</span> {title}
      </h2>
      {children}
    </section>
  );
}

export function LinkHelp() {
  return (
    <div className="space-y-3 text-sm [overflow-wrap:anywhere]">
      <h3 className="font-semibold">Ambil link di Google Forms</h3>
      <ol className="help-steps">
        <li>
          Buka formulir sebagai editor. Tambahkan pertanyaan{" "}
          <strong>Kode panitia</strong> dengan tipe{" "}
          <strong>Jawaban singkat</strong>. Sebaiknya aktifkan{" "}
          <strong>Wajib diisi</strong>.
        </li>
        <li>
          Klik menu tiga titik (⋮) di kanan atas, lalu pilih{" "}
          <strong>Isi otomatis formulir</strong> (Pre-fill form).
        </li>
        <li>
          Isi hanya kolom Kode panitia dengan <code>CONTOH123</code>. Klik{" "}
          <strong>Dapatkan link</strong>, lalu <strong>Salin link</strong>.
        </li>
        <li>
          Tempel link lengkap di kolom <strong>URL pre-filled</strong> di atas.
          Jika muncul beberapa pilihan, pilih parameter dengan nilai contoh{" "}
          <code>CONTOH123</code>.
        </li>
      </ol>
      <p className="muted">
        Link pendek <code>forms.gle</code> dan link dari{" "}
        <strong>Salin link responden</strong> tidak menampilkan parameter kode
        yang dibutuhkan FormQR.
      </p>
      <h3 className="font-semibold">Buat QR untuk setiap panitia</h3>
      <ol className="help-steps">
        <li>
          Di Excel, buat satu kolom dengan judul <code>kode_panitia</code>.
        </li>
        <li>
          Buat kode pendek yang unik untuk tiap panitia, satu kode per baris.{" "}
          <strong>Isi hanya kode panitia, tanpa nama panitia.</strong>
        </li>
        <li>
          Unggah file Excel di bagian <strong>Daftar kode</strong>, lalu klik{" "}
          <strong>Buat QR</strong>.
        </li>
      </ol>
    </div>
  );
}

type UploadProps = {
  fileName: string;
  pending: boolean;
  error: string;
  data: ImportResult | null;
  onFile: (file: File) => void;
  onRemove: () => void;
};

export function Upload({
  fileName,
  pending,
  error,
  data,
  onFile,
  onRemove,
}: UploadProps) {
  const picker = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [templateError, setTemplateError] = useState("");

  async function saveTemplate(format: "csv" | "xlsx") {
    try {
      download(await createTemplate(format), `template-kode-panitia.${format}`);
      setTemplateError("");
    } catch (error) {
      setTemplateError(messageOf(error, "Template tidak dapat dibuat."));
    }
  }

  return (
    <>
      <input
        ref={picker}
        type="file"
        hidden
        accept=".xlsx,.csv"
        aria-label="File daftar kode"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) onFile(file);
        }}
      />
      <div
        className="dropzone"
        data-dragging={dragging}
        onDragOver={(event) => {
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
          setDragging(true);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null))
            setDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          const file = event.dataTransfer.files[0];
          if (file) onFile(file);
        }}
      >
        <p className="file-name">
          {fileName || "Lepas file XLSX atau CSV di sini"}
        </p>
        <p className="muted">
          {fileName
            ? pending
              ? "Membaca file…"
              : data?.sheet
                ? `Sheet ${data.sheet}`
                : "Daftar kode"
            : "Satu kolom kode_panitia · Maksimal 5 MB"}
        </p>
        <div className="actions justify-center">
          <button type="button" onClick={() => picker.current?.click()}>
            {fileName ? "Ganti file" : "Pilih file"}
          </button>
          {fileName && (
            <button type="button" className="subtle" onClick={onRemove}>
              Hapus file
            </button>
          )}
        </div>
      </div>
      <div className="actions templates">
        <span className="muted">Unduh template</span>
        <button
          type="button"
          className="text-button"
          onClick={() => void saveTemplate("csv")}
        >
          CSV
        </button>
        <button
          type="button"
          className="text-button"
          onClick={() => void saveTemplate("xlsx")}
        >
          XLSX
        </button>
      </div>
      {(error || templateError) && (
        <p className="error" role="alert">
          {error || templateError}
        </p>
      )}
      {data && (
        <div className="import-summary">
          <p role="status">
            <strong>{data.validRows.length} kode valid</strong>{" "}
            <span className="muted">· {data.duplicateCount} kode duplikat</span>
          </p>
          {data.validRows.length > 0 && (
            <ul className="samples" aria-label="Sampel kode">
              {data.validRows.slice(0, 4).map(({ code, row }) => (
                <li key={row}>
                  <span>Baris {row}</span> <b>{code}</b>
                </li>
              ))}
            </ul>
          )}
          {data.errors.length > 0 && (
            <details open className="issue-list error">
              <summary>{data.errors.length} masalah pada daftar kode</summary>
              <ul>
                {data.errors.map(({ row, message }, index) => (
                  <li key={index}>
                    {row ? `Baris ${row} · ` : ""}
                    {message}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {data.warnings.length > 0 && (
            <details className="issue-list">
              <summary>{data.warnings.length} peringatan format</summary>
              <ul>
                {data.warnings.map(({ row, message }) => (
                  <li key={row}>
                    Baris {row} · {message}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </>
  );
}

type StyleProps = {
  style: QrStyle;
  problem: string;
  logoError: string;
  logoPending: boolean;
  onChange: (style: QrStyle) => void;
  onLogo: (file: File) => void;
  onReset: () => void;
};

export function StyleControls({
  style,
  problem,
  logoError,
  logoPending,
  onChange,
  onLogo,
  onReset,
}: StyleProps) {
  const { center } = style;
  const setCenter = (next: Center) => onChange({ ...style, center: next });
  return (
    <>
      <fieldset>
        <legend>Isi tengah</legend>
        <div className="segments">
          <label>
            <input
              type="radio"
              name="center"
              checked={center.kind === "none"}
              onChange={() => setCenter({ kind: "none" })}
            />{" "}
            Tanpa isi
          </label>
          <label>
            <input
              type="radio"
              name="center"
              checked={center.kind === "logo"}
              onChange={() =>
                setCenter({ kind: "logo", logo: null, percent: 10 })
              }
            />{" "}
            Logo
          </label>
          <label>
            <input
              type="radio"
              name="center"
              checked={center.kind === "text"}
              onChange={() =>
                setCenter({ kind: "text", text: "", useCode: false })
              }
            />{" "}
            Teks
          </label>
        </div>
      </fieldset>
      {center.kind === "logo" && (
        <div className="stack gap-3">
          <label className="field">
            Logo PNG atau JPEG, maksimal 2 MB
            <input
              type="file"
              accept="image/png,image/jpeg"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) onLogo(file);
              }}
            />
          </label>
          {logoPending && <p role="status">Memproses logo…</p>}
          {logoError && (
            <p className="error" role="alert">
              {logoError}
            </p>
          )}
          {center.logo && (
            <div className="actions">
              <img
                className="logo-thumb"
                src={center.logo.dataUrl}
                alt="Logo yang diunggah"
              />
              <button
                type="button"
                onClick={() => setCenter({ ...center, logo: null })}
              >
                Hapus logo
              </button>
            </div>
          )}
          <label className="field">
            Ukuran maksimum logo ({center.percent}%)
            <input
              type="range"
              min="10"
              max="15"
              value={center.percent}
              onChange={(event) =>
                setCenter({ ...center, percent: event.target.valueAsNumber })
              }
            />
          </label>
        </div>
      )}
      {center.kind === "text" && (
        <div className="stack gap-3">
          <label className="field">
            Sumber teks
            <select
              value={center.useCode ? "code" : "fixed"}
              onChange={(event) =>
                setCenter({ ...center, useCode: event.target.value === "code" })
              }
            >
              <option value="fixed">Teks sama untuk semua QR</option>
              <option value="code">Kode tiap panitia</option>
            </select>
          </label>
          {!center.useCode && (
            <label className="field">
              Teks tengah{" "}
              <input
                type="text"
                value={center.text}
                onChange={(event) =>
                  setCenter({ ...center, text: event.target.value })
                }
              />
              <span className="muted">Maksimal 8 karakter, satu baris.</span>
            </label>
          )}
        </div>
      )}
      <div className="actions settings-footer">
        <label className="check">
          <input
            type="checkbox"
            checked={style.label}
            onChange={(event) =>
              onChange({ ...style, label: event.target.checked })
            }
          />{" "}
          Tampilkan kode di bawah QR
        </label>
        <button className="text-button" type="button" onClick={onReset}>
          Reset tampilan
        </button>
      </div>
      {problem && (
        <p className="error" role="status">
          {problem}
        </p>
      )}
    </>
  );
}
