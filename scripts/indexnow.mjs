// Tell IndexNow (Bing, Yandex, Seznam, Naver and others) which published
// pages changed in a push. Google does not participate; Search Console still
// owns Google indexing. Usage:
//   node scripts/indexnow.mjs --base <sha> --head <sha>
//   node scripts/indexnow.mjs --base <sha> --head <sha> --dry-run
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SITE = path.join(ROOT, "site");
const SITE_ORIGIN = "https://yklovepython.github.io";
const SITE_BASE = "/halfsize/";
const KEY = "9f2c7a4e6b1d8c3f5a0e9d2b7c4f6a1e";
const KEY_FILE = path.join(SITE, `${KEY}.txt`);
const KEY_URL = `${SITE_ORIGIN}${SITE_BASE}${KEY}.txt`;
const ENDPOINT = "https://api.indexnow.org/indexnow";

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name, fallback) => {
  const index = args.indexOf(name);
  return index === -1 ? fallback : args[index + 1];
};

const base = option("--base", "HEAD~1");
const head = option("--head", "HEAD");
const dryRun = flag("--dry-run");

const sitemap = fs.readFileSync(path.join(SITE, "sitemap.xml"), "utf8");
const published = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]));

const changed = execFileSync(
  "git",
  ["diff", "--name-only", "--diff-filter=ACMR", base, head, "--", "site"],
  { cwd: ROOT, encoding: "utf8" },
)
  .split(/\r?\n/)
  .filter((file) => file.endsWith(".html") && fs.existsSync(path.join(ROOT, file)));

const urlList = [
  ...new Set(
    changed
      .map((file) => {
        const rel = file.replace(/\\/g, "/").replace(/^site\//, "");
        if (rel === "index.html") return `${SITE_ORIGIN}${SITE_BASE}`;
        if (rel.endsWith("/index.html")) return `${SITE_ORIGIN}${SITE_BASE}${rel.slice(0, -"index.html".length)}`;
        return null;
      })
      .filter((url) => url && published.has(url)),
  ),
].sort();

if (urlList.length === 0) {
  console.log("IndexNow: no published HTML pages changed; nothing to submit.");
  process.exit(0);
}

if (dryRun) {
  console.log(`IndexNow dry run: ${urlList.length} URL(s)`);
  console.log(urlList.join("\n"));
  process.exit(0);
}

if (!fs.existsSync(KEY_FILE) || fs.readFileSync(KEY_FILE, "utf8").trim() !== KEY) {
  throw new Error(`IndexNow key file missing or does not contain the key: ${KEY_FILE}`);
}

if (published.size === 0) throw new Error("IndexNow: sitemap.xml has no URLs");
const keyCheck = await fetch(KEY_URL);
const keyBody = (await keyCheck.text()).trim();
if (keyCheck.status !== 200 || keyBody !== KEY) {
  throw new Error(`IndexNow key URL is not live yet (${keyCheck.status}): ${KEY_URL}`);
}

const response = await fetch(ENDPOINT, {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({
    host: new URL(SITE_ORIGIN).host,
    key: KEY,
    keyLocation: KEY_URL,
    urlList,
  }),
});
const responseBody = (await response.text()).trim();
console.log(`IndexNow: submitted ${urlList.length} URL(s), HTTP ${response.status}`);
if (![200, 202].includes(response.status)) {
  if (responseBody) console.error(responseBody.slice(0, 500));
  process.exit(1);
}
