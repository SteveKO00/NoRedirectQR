/**
 * Verifies every messages/<locale>.json has exactly the keys of en.json, the same array
 * lengths, no empty strings (except intentionally empty English ones), and the same
 * {placeholders} as English. Run: npm run test:i18n
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), "messages");
const en = JSON.parse(fs.readFileSync(path.join(dir, "en.json"), "utf8"));
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "en.json");
const placeholders = (s) => (s.match(/\{\w+\}/g) || []).sort().join(",");
let problems = 0;

function walk(base, other, at, file) {
  const report = (msg) => {
    problems++;
    console.log(`${file}: ${at || "(root)"} — ${msg}`);
  };
  if (Array.isArray(base)) {
    if (!Array.isArray(other)) return report("expected array");
    if (other.length !== base.length) report(`array length ${other.length} ≠ ${base.length}`);
    base.forEach((b, i) => other[i] !== undefined && walk(b, other[i], `${at}[${i}]`, file));
  } else if (base && typeof base === "object") {
    if (!other || typeof other !== "object" || Array.isArray(other)) return report("expected object");
    for (const k of Object.keys(base)) {
      if (!(k in other)) report(`missing key "${k}"`);
      else walk(base[k], other[k], at ? `${at}.${k}` : k, file);
    }
    for (const k of Object.keys(other)) if (!(k in base)) report(`extra key "${k}"`);
  } else if (typeof base === "string") {
    if (typeof other !== "string") return report("expected string");
    if (base !== "" && other.trim() === "" && !at.endsWith("translationNote") && !at.endsWith("headers[0]")) report("empty string");
    if (placeholders(base) !== placeholders(other)) report(`placeholders ${placeholders(other)} ≠ ${placeholders(base)}`);
  }
}

for (const f of files) walk(en, JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")), "", f);
console.log(problems ? `\n${problems} problem(s) in ${files.length} locale files` : `All ${files.length} locale files match en.json`);
process.exit(problems ? 1 : 0);
