import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, it } from "vitest";

it("prints InfoGrid titles, labels and optional examples as literal text", { timeout: 30_000 }, () => {
  const cwd = mkdtempSync(join(tmpdir(), "book-pdf-"));
  try {
    const book = join(cwd, "src/content/book");
    mkdirSync(book, { recursive: true });
    mkdirSync(join(cwd, "messages"));
    writeFileSync(join(cwd, "messages/en.json"), "{}");
    const templateExample = "`Say {name}`";
    const grid = String.raw`
<InfoGrid items={[
  { icon: "target", title: "太通用", description: "Add <context> & details", example: "Say {name} \"hello\" **literally**" },
  { label: "Shorter", description: "Limit words", example: "Use 50 words", exampleType: "text" },
  { label: "Data", description: "Print exactly", example: "{\"list\":[1]}\n<Output /> C:\\tmp" },
  { label: "Single", description: "Use a name", example: 'Say {name}' },
  { label: "Template", description: "Use a name", example: ${templateExample} },
  { label: "Dynamic", description: "Keep this", example: makeExample() },
  { label: "Format", description: "Use a list" }
]} />
`;
    const fence = "```\nexample\n```";
    const chapter = [fence, grid, fence].join("\n\n").replace(/\r?\n/g, "\r\n");
    writeFileSync(join(book, "08-iterative-refinement.mdx"), chapter);

    const tsx = createRequire(import.meta.url).resolve("tsx/cli");
    execFileSync(process.execPath, [tsx, resolve("scripts/generate-book-pdf.ts"), "--print"], {
      cwd,
      timeout: 25_000,
    });

    const html = readFileSync(join(cwd, "public/book-pdf/book-en-print.html"), "utf8");
    const doc = new DOMParser().parseFromString(html, "text/html");
    const items = doc.querySelectorAll(".info-item");
    expect(items).toHaveLength(7);
    expect(items[0].textContent).toContain("太通用: Add <context> & details");
    expect(items[0].querySelector("code")?.textContent).toBe('Say {name} "hello" **literally**');
    expect(items[1].textContent).toContain("Shorter: Limit words");
    expect(items[1].querySelector("em")?.textContent).toBe("Use 50 words");
    expect(items[2].querySelector("code")?.textContent).toBe('{"list":[1]}\n<Output /> C:\\tmp');
    expect(items[3].querySelector("code")?.textContent).toBe("Say {name}");
    expect(items[4].querySelector("code")?.textContent).toBe("Say {name}");
    expect(items[5].textContent).toBe("Dynamic: Keep this");
    expect(items[6].textContent).toBe("Format: Use a list");
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
