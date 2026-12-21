const fullLinkHelp = "Gunakan link pre-filled lengkap dari Google Forms.";

export function parseFormUrl(input: string) {
  const trimmed = input.trim();
  const authority = /^https:\/\/([^/?#\\]+)/i.exec(trimmed)?.[1];
  if (!authority || authority.includes("@")) throw new Error(fullLinkHelp);
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new Error(fullLinkHelp);
  }

  if (
    url.protocol !== "https:" ||
    url.hostname !== "docs.google.com" ||
    url.username ||
    url.password ||
    url.port ||
    !/^\/forms\/(?:u\/\d+\/)?d\/(?:e\/)?[\w-]+\/viewform$/.test(url.pathname)
  ) {
    throw new Error(fullLinkHelp);
  }

  const candidates = [...new Set(url.searchParams.keys())]
    .filter((name) => /^entry\.\d+$/.test(name))
    .map((name) => {
      const values = url.searchParams.getAll(name);
      const problem =
        values.length !== 1
          ? "Parameter berulang tidak didukung."
          : !values[0].trim()
            ? "Nilai contoh harus diisi di Google Forms."
            : "";
      return { name, values, problem };
    });

  if (!candidates.length) throw new Error(fullLinkHelp);
  return { url: url.href, candidates };
}

export type FormLink = ReturnType<typeof parseFormUrl>;

export function buildFormUrl(form: FormLink, target: string, code: string) {
  const candidate = form.candidates.find(({ name }) => name === target);
  if (!candidate || candidate.problem) {
    throw new Error(candidate?.problem || "Pilih parameter kode panitia.");
  }
  const url = new URL(form.url);
  url.searchParams.set(target, code);
  return url.href;
}
