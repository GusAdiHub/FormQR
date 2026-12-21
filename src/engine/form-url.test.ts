import { describe, expect, it } from "vitest";
import { buildFormUrl, parseFormUrl } from "./form-url";

const base = "https://docs.google.com/forms/d/e/FORM_ID/viewform";

describe("Google Forms URL", () => {
  it.each([
    "https://forms.gle/123",
    "https://docs.google.com.evil.test/forms/d/e/ID/viewform?entry.1=x",
    "https://@docs.google.com/forms/d/ID/viewform?entry.1=x",
    "https:docs.google.com/forms/d/ID/viewform?entry.1=x",
    "https://user@docs.google.com/forms/d/ID/viewform?entry.1=x",
    "https://docs.google.com:444/forms/d/ID/viewform?entry.1=x",
    "http://docs.google.com/forms/d/ID/viewform?entry.1=x",
    "https://docs.google.com/forms/d/ID/edit?entry.1=x",
    base + "?entry.foo=x",
    "invalid",
  ])("menolak %s", (url) => expect(() => parseFormUrl(url)).toThrow());

  it("menerima variasi akun dan mendekode contoh", () => {
    const form = parseFormUrl(
      "https://docs.google.com/forms/u/2/d/ID/viewform?entry.5=A+B%2B",
    );
    expect(form.candidates[0]).toMatchObject({ values: ["A B+"], problem: "" });
  });

  it("menunjukkan parameter berulang dan kosong", () => {
    const form = parseFormUrl(base + "?entry.1=a&entry.1=b&entry.2=");
    expect(form.candidates).toHaveLength(2);
    expect(() => buildFormUrl(form, "entry.1", "x")).toThrow(/berulang/);
    expect(() => buildFormUrl(form, "entry.2", "x")).toThrow(/contoh/);
  });

  it.each(["0005", "A + & ñ 印尼", "%20"])(
    "mengganti hanya target dengan %s",
    (code) => {
      const form = parseFormUrl(
        base + "?usp=pp_url&entry.1=a&entry.2=b&entry.2=c&x=1&x=#bagian",
      );
      const url = new URL(buildFormUrl(form, "entry.1", code));
      expect(url.searchParams.get("entry.1")).toBe(code);
      expect(url.searchParams.getAll("entry.2")).toEqual(["b", "c"]);
      expect(url.searchParams.getAll("x")).toEqual(["1", ""]);
      expect(url.searchParams.get("usp")).toBe("pp_url");
      expect(url.hash).toBe("#bagian");
      expect(url.origin + url.pathname).toBe(base);
    },
  );
});
