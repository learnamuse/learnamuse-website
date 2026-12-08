/**
 * Helpers for scripts/teacher.ts: line prompter (works with a TTY and with piped stdin), a tiny
 * file transaction (rollback on validation failure), slugs, digits, dotted-path set/unset.
 */
import fs from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";

/* ------------------------------------------------------------------ prompter */

/**
 * Reads stdin line by line into a queue, so answers piped in all at once are not lost
 * (readline's question() drops lines that arrive while no question is pending).
 * `next()` resolves to null at end of input.
 */
export class Prompter {
  private queue: string[] = [];
  private waiting: ((line: string | null) => void) | null = null;
  private closed = false;
  private rl = createInterface({ input: process.stdin, terminal: false });

  constructor() {
    this.rl.on("line", (line) => {
      if (this.waiting) {
        const w = this.waiting;
        this.waiting = null;
        w(line);
      } else this.queue.push(line);
    });
    this.rl.on("close", () => {
      this.closed = true;
      if (this.waiting) {
        const w = this.waiting;
        this.waiting = null;
        w(null);
      }
    });
  }

  /** Print `prompt` and read one line (null at end of input). */
  async line(prompt: string): Promise<string | null> {
    process.stdout.write(prompt);
    let answer: string | null;
    if (this.queue.length) answer = this.queue.shift()!;
    else if (this.closed) answer = null;
    else answer = await new Promise<string | null>((resolve) => (this.waiting = resolve));
    // Echo piped answers so a transcript stays readable.
    if (!process.stdin.isTTY) process.stdout.write((answer ?? "") + "\n");
    return answer;
  }

  close() {
    this.rl.close();
  }
}

export class EndOfInput extends Error {
  constructor() {
    super("input ended before the wizard finished — nothing was saved");
  }
}

/* ------------------------------------------------------------------ transaction */

/** Records every file it touches so all changes can be undone together. */
export class FileTx {
  private originals = new Map<string, Buffer | null>();

  private remember(file: string) {
    if (!this.originals.has(file)) this.originals.set(file, fs.existsSync(file) ? fs.readFileSync(file) : null);
  }

  write(file: string, data: string | Buffer) {
    this.remember(file);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, data);
  }

  copy(src: string, dest: string) {
    this.write(dest, fs.readFileSync(src));
  }

  remove(file: string) {
    this.remember(file);
    fs.rmSync(file, { force: true });
  }

  /** Call before a helper writes `file` itself (e.g. writeRoutesLock), so it is rolled back too. */
  track(file: string) {
    this.remember(file);
  }

  rollback() {
    for (const [file, data] of this.originals) {
      if (data === null) fs.rmSync(file, { force: true });
      else fs.writeFileSync(file, data);
    }
  }
}

/* ------------------------------------------------------------------ small utils */

export function slugify(nameEn: string): string {
  return nameEn
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Persian (۰-۹) and Arabic-Indic (٠-٩) digits → Latin. */
export function latinDigits(s: string): string {
  return s.replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0)).replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

export function today(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Strings typed in the terminal: collapse runs of spaces, trim. */
export function clean(s: string): string {
  return s.replace(/[ \t]+/g, " ").trim();
}

/** Display width-agnostic left pad (Persian text will not align perfectly; good enough). */
export function pad(s: string, n: number): string {
  return s.length >= n ? s : s + " ".repeat(n - s.length);
}

/* ------------------------------------------------------------------ dotted paths */

type Obj = Record<string, unknown>;

function splitPath(p: string): string[] {
  const parts = p.split(".").filter(Boolean);
  if (!parts.length) throw new Error(`empty path`);
  return parts;
}

/** Set `a.b.0.c` on an object, creating objects / arrays on the way. */
export function setPath(target: Obj, dotted: string, value: unknown) {
  const parts = splitPath(dotted);
  let cur: Obj = target;
  parts.slice(0, -1).forEach((k, i) => {
    if (cur[k] === undefined || cur[k] === null || typeof cur[k] !== "object") cur[k] = /^\d+$/.test(parts[i + 1]) ? [] : {};
    cur = cur[k] as Obj;
  });
  cur[parts.at(-1)!] = value;
}

/** Delete `a.b` (or remove an array element `a.2`). */
export function unsetPath(target: Obj, dotted: string) {
  const parts = splitPath(dotted);
  let cur: unknown = target;
  for (const k of parts.slice(0, -1)) {
    cur = (cur as Obj | undefined)?.[k];
    if (cur === undefined || cur === null) return;
  }
  const last = parts.at(-1)!;
  if (Array.isArray(cur) && /^\d+$/.test(last)) cur.splice(Number(last), 1);
  else delete (cur as Obj)[last];
}

/** `--set` values: JSON when it parses (true, 12, ["a"], {"fa":"…"}), otherwise the raw string. */
export function parseSetValue(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}
