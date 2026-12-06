import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { IS_SEA } from "./self.mjs";

// Right-click integration is per-user and lives entirely under HKCU, so it
// needs no administrator prompt and removing it is a plain registry delete.
// Extensions are registered through SystemFileAssociations, which is how a
// shell verb applies to every .mp4 no matter which app owns the default
// association.
const BASE = "HKCU\\Software\\Classes\\SystemFileAssociations";
export const DEFAULT_EXTENSIONS = [".mp4", ".mov", ".mkv", ".avi", ".webm", ".m4v", ".wmv"];

const ITEMS = [
  { key: "20mb", args: ["--to", "20mb"], en: "Compress to 20 MB", zh: "压缩到 20 MB" },
  { key: "16mb", args: ["--to", "16mb"], en: "Compress to 16 MB", zh: "压缩到 16 MB" },
  { key: "10mb", args: ["--to", "10mb"], en: "Compress to 10 MB", zh: "压缩到 10 MB" },
  { key: "quality", args: ["--crf", "23"], en: "High quality (CRF 23)", zh: "高质量压缩 (CRF 23)" },
];

function prefersChinese() {
  const forced = String(process.env.HALFSIZE_LANG || "").toLowerCase();
  if (forced === "zh" || forced === "en") return forced === "zh";
  try {
    return String(Intl.DateTimeFormat().resolvedOptions().locale || "").toLowerCase().startsWith("zh");
  } catch {
    return false;
  }
}

// The command has to outlive the terminal that installed it. Inside the single
// executable that is just the executable; from npm it is node plus the real
// script path, because `halfsize` may not be on PATH.
export function launcherParts() {
  if (IS_SEA) return [process.execPath];
  return [process.execPath, fileURLToPath(new URL("../bin/halfsize.mjs", import.meta.url))];
}

function quote(value) {
  return `"${String(value).replace(/"/g, '\\"')}"`;
}

export function menuCommand(args) {
  return [...launcherParts().map(quote), '"%1"', ...args, "--pause"].join(" ");
}

export function menuLabels(chinese = prefersChinese()) {
  return {
    parent: chinese ? "用 halfsize 压缩" : "Compress with halfsize",
    items: ITEMS.map((item) => ({ key: item.key, label: chinese ? item.zh : item.en })),
  };
}

function reg(args, { ignoreFailure = false } = {}) {
  const result = spawnSync("reg.exe", args, { encoding: "utf8", windowsHide: true });
  if (result.error) throw result.error;
  if (result.status !== 0 && !ignoreFailure) {
    const detail = (result.stderr || result.stdout || "").trim();
    throw new Error(`Could not update the Windows context menu${detail ? `: ${detail}` : "."}`);
  }
  return result;
}

function refreshExplorer() {
  // Explorer caches shell verbs. This asks it to rebuild them; if the command
  // is unavailable on an old Windows build the change still appears on the next
  // Explorer restart, so a failure here is not worth reporting.
  spawnSync("ie4uinit.exe", ["-show"], { stdio: "ignore", windowsHide: true, timeout: 5000 });
}

export function installMenu(options = {}) {
  if (process.platform !== "win32") {
    throw new Error("The right-click menu is Windows-only. On macOS and Linux, use the CLI or `halfsize --web`.");
  }
  const extensions = options.extensions || DEFAULT_EXTENSIONS;
  const labels = menuLabels(options.chinese);

  for (const extension of extensions) {
    if (!/^\.[a-z0-9]+$/i.test(extension)) throw new Error(`Unsupported extension "${extension}".`);
    const root = `${BASE}\\${extension}\\shell\\halfsize`;
    reg(["add", root, "/v", "MUIVerb", "/d", labels.parent, "/f"]);
    // An empty SubCommands value tells Explorer to build the submenu from the
    // nested shell\* keys below. Without it the parent key would look like a
    // command with no target.
    reg(["add", root, "/v", "SubCommands", "/d", "", "/f"]);
    for (const item of ITEMS) {
      const itemKey = `${root}\\shell\\${item.key}`;
      const label = labels.items.find((entry) => entry.key === item.key)?.label || item.en;
      reg(["add", itemKey, "/v", "MUIVerb", "/d", label, "/f"]);
      reg(["add", `${itemKey}\\command`, "/ve", "/d", menuCommand(item.args), "/f"]);
    }
  }

  refreshExplorer();
  return { extensions: [...extensions], items: ITEMS.length };
}

export function uninstallMenu(options = {}) {
  if (process.platform !== "win32") {
    throw new Error("The right-click menu is Windows-only.");
  }
  const extensions = options.extensions || DEFAULT_EXTENSIONS;
  let removed = 0;
  for (const extension of extensions) {
    if (!/^\.[a-z0-9]+$/i.test(extension)) continue;
    const result = reg(["delete", `${BASE}\\${extension}\\shell\\halfsize`, "/f"], { ignoreFailure: true });
    if (result.status === 0) removed++;
  }
  refreshExplorer();
  return { extensions: [...extensions], removed };
}

export function menuInstalled(options = {}) {
  if (process.platform !== "win32") return false;
  const extensions = options.extensions || DEFAULT_EXTENSIONS;
  return extensions.some(
    (extension) => reg(["query", `${BASE}\\${extension}\\shell\\halfsize`, "/ve"], { ignoreFailure: true }).status === 0,
  );
}
