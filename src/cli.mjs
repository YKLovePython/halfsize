import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { probe } from "./probe.mjs";
import { planEncode, estimateBytes } from "./plan.mjs";
import { encodeToSize } from "./encode.mjs";
import { measureQuality, verdict, qualityGate } from "./quality.mjs";
import { bytes, duration, bitrate, ratio, parseSize, clock } from "./human.mjs";
import { VERSION, IS_SEA, selfCommand } from "./self.mjs";
import { installMenu, uninstallMenu, menuInstalled, launcherParts, menuLabels } from "./winmenu.mjs";

const REPO_URL = "https://github.com/YKLovePython/halfsize";

let starPromptShown = false;

function prefersChinese() {
  const forced = String(process.env.HALFSIZE_LANG || "").toLowerCase();
  if (forced === "zh" || forced === "en") return forced === "zh";
  try {
    return String(Intl.DateTimeFormat().resolvedOptions().locale || "").toLowerCase().startsWith("zh");
  } catch {
    return false;
  }
}

function shouldShowStarPrompt() {
  if (starPromptShown) return false;
  if (process.env.HALFSIZE_NO_PROMO) return false;
  if (process.env.CI) return false;
  return Boolean(process.stdout.isTTY) || process.env.HALFSIZE_PROMO === "1";
}

// One quiet ask after a successful encode, never in --json/--dry-run output and
// never more than once per run. Set HALFSIZE_NO_PROMO=1 to silence it.
function printStarPrompt() {
  if (!shouldShowStarPrompt()) return;
  starPromptShown = true;
  console.log("");
  console.log(
    prefersChinese()
      ? "  如果这次帮你省掉了重新上传，点个 star 能让更多人找到它："
      : "  If this saved you a failed upload, a star helps others find it:",
  );
  console.log(`  ${REPO_URL}`);
  console.log("");
}

const HELP = `
  halfsize ${VERSION} - compress a video to an exact size, and prove it still looks the same.

  Usage
    halfsize <file> --to 25mb          Compress to a target size
    halfsize <file> --for discord      Use a platform's upload limit
    halfsize a.mp4 b.mp4 --to 10mb     Compress several files in a row
    halfsize <file> --to 25mb --codec h265
    halfsize <file> --crf 23           Quality-first mode
    halfsize <file>                    Quality mode when no size is given
    halfsize --web                     Open the local app
    halfsize --web --port 8080         Use a different port
    halfsize --install-menu            Add a right-click menu (Windows)
    halfsize --uninstall-menu          Remove that menu
    halfsize --doctor                  Check FFmpeg and hardware encoders
    halfsize --fix                     ${IS_SEA ? "Download FFmpeg if this download has none" : "Download FFmpeg when npm skipped it"}
    halfsize --mcp                     Run as an MCP server on stdio (for AI agents)

  Options
    --to <size>       Target size: 25mb, 700k, 1.5gb
    --for <app>       Target cap for discord, whatsapp, wechat, gmail, outlook, email, twitter
    --crf <n>         Quality mode (18 best / 23 balanced / 28 small)
    --codec <name>    h264 (default, compatible) or h265 (smaller)
    --preset <name>   ultrafast..veryslow (default: medium)
    --out <file>      Output path
    --no-audio        Drop the audio track
    --no-verify       Skip the SSIM/VMAF check
    --no-downscale    Never reduce resolution
    --force           Encode even when the target is below the minimum for this duration
    --min-vmaf <n>    Fail (exit 2) when the measured VMAF is below n
    --json            Machine-readable result
    --dry-run         Print the plan, do not encode
    --pause           Keep the window open after the run (for drag and drop)
    --port <n>        Port for --web (default 4174)
    -h, --help        Show this help
    -v, --version     Show version

  Why
    "Just make it smaller" is easy. "Make it fit in 25 MB and still look identical"
    is the part everyone gets wrong. halfsize computes the bitrate, picks the
    resolution, encodes twice, then measures the result with SSIM and VMAF.

  Environment
    HALFSIZE_FFMPEG   Path to a specific FFmpeg binary
    HALFSIZE_NO_PROMO Set to 1 to hide the post-run repository link
`;

const DEFAULTS = { codec: "h264", preset: "medium", verify: true, downscale: true, audio: true };

const PRESETS = ["ultrafast", "superfast", "veryfast", "faster", "fast", "medium", "slow", "slower", "veryslow"];

// Current upload caps as people hit them (checked November 2026). Discord raised
// its free cap to 20 MB in August 2026 and WeChat's chat-video cap is 20 MB.
// Caps change, so --to always wins if a preset is wrong for your account tier.
//
// Email limits apply to the encoded message, and base64 adds ~33% to a binary
// attachment: a 20 MB file becomes a 26.7 MB message and bounces at Gmail's
// 25 MB. 18 MB raw is the safe number for Gmail; Outlook's 20 MB message limit
// works out to about 15 MB raw.
export const PLATFORMS = {
  discord: { bytes: 20 * 1_000_000, label: "Discord free (20 MB)" },
  whatsapp: { bytes: 16 * 1_000_000, label: "WhatsApp media (16 MB)" },
  wechat: { bytes: 20 * 1_000_000, label: "WeChat video (20 MB)" },
  gmail: { bytes: 18 * 1_000_000, label: "Gmail (25 MB message)" },
  outlook: { bytes: 15 * 1_000_000, label: "Outlook.com (20 MB message)" },
  email: { bytes: 18 * 1_000_000, label: "Email, Gmail-safe (18 MB file)" },
  twitter: { bytes: 512 * 1_000_000, label: "X / Twitter (512 MB)" },
};

function platformFor(name) {
  const key = String(name || "").toLowerCase();
  const found = PLATFORMS[key];
  if (!found) {
    throw new Error(`Unknown platform "${name}". Use one of: ${Object.keys(PLATFORMS).join(", ")}.`);
  }
  return { key, ...found };
}

function parseArgs(argv) {
  const args = { _: [], flags: { ...DEFAULTS } };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h" || a === "--help") args.flags.help = true;
    else if (a === "-v" || a === "--version") args.flags.version = true;
    else if (a === "--json") args.flags.json = true;
    else if (a === "--dry-run") args.flags.dryRun = true;
    else if (a === "--no-verify") args.flags.verify = false;
    else if (a === "--no-downscale") args.flags.downscale = false;
    else if (a === "--no-audio") args.flags.audio = false;
    else if (a === "--force") args.flags.force = true;
    else if (a === "--web") args.flags.web = true;
    else if (a === "--doctor") args.flags.doctor = true;
    else if (a === "--fix") args.flags.fix = true;
    else if (a === "--mcp") args.flags.mcp = true;
    else if (a === "--pause") args.flags.pause = true;
    else if (a === "--install-menu") args.flags.installMenu = true;
    else if (a === "--uninstall-menu") args.flags.uninstallMenu = true;
    else if (a === "--port") {
      const raw = required(argv, ++i, "--port");
      const value = Number(raw);
      if (!Number.isInteger(value) || value < 0 || value > 65535) {
        throw new Error(`--port needs a number between 0 and 65535, not "${raw}".`);
      }
      args.flags.port = value;
    }
    else if (a === "--to") args.flags.to = required(argv, ++i, "--to");
    else if (a === "--for") args.flags.for = required(argv, ++i, "--for");
    else if (a === "--crf") {
      const raw = required(argv, ++i, "--crf");
      const value = Number(raw);
      if (!Number.isInteger(value) || value < 0 || value > 51) {
        throw new Error(`--crf needs a whole number between 0 and 51, not "${raw}".`);
      }
      args.flags.crf = value;
    } else if (a === "--min-vmaf") {
      const raw = required(argv, ++i, "--min-vmaf");
      const value = Number(raw);
      if (!Number.isFinite(value) || value < 0 || value > 100) {
        throw new Error(`--min-vmaf needs a number between 0 and 100, not "${raw}".`);
      }
      args.flags.minVmaf = value;
    } else if (a === "--codec") {
      const value = required(argv, ++i, "--codec").toLowerCase();
      if (value !== "h264" && value !== "h265") throw new Error(`--codec must be h264 or h265, not "${value}".`);
      args.flags.codec = value;
    } else if (a === "--preset") {
      const value = required(argv, ++i, "--preset").toLowerCase();
      if (!PRESETS.includes(value)) {
        throw new Error(`Unknown preset "${value}". Use one of: ${PRESETS.join(", ")}.`);
      }
      args.flags.preset = value;
    } else if (a === "--out") args.flags.out = required(argv, ++i, "--out");
    else if (a.startsWith("-")) throw new Error(`Unknown option ${a}`);
    else args._.push(a);
  }
  return args;
}

function required(argv, index, flag) {
  const value = argv[index];
  if (value === undefined || String(value).startsWith("-")) throw new Error(`Missing value for ${flag}.`);
  return value;
}

// A console started by Explorer for a drag-and-drop or a double-click closes
// the moment the process exits, so the user never sees the result. Detect that
// specific launch (not every run from a terminal) and wait for Enter.
export async function main(argv) {
  const args = parseArgs(argv);
  const pause = args.flags.pause || shouldAutoPause(argv, args.flags);
  try {
    await run(args);
  } finally {
    if (pause && !args.flags.mcp) await waitForEnter(Boolean(args.flags.json));
  }
}

function shouldAutoPause(argv, flags) {
  if (!IS_SEA || process.platform !== "win32") return false;
  if (flags.mcp || flags.pause) return false;
  if (argv.some((arg) => String(arg).startsWith("-"))) return false;
  return parentIsExplorer();
}

function parentIsExplorer() {
  try {
    const out = spawnSync("tasklist", ["/FI", `PID eq ${process.ppid}`, "/FO", "CSV", "/NH"], {
      encoding: "utf8",
      windowsHide: true,
      timeout: 5000,
    });
    const first = String(out.stdout || "").trim().split(/\r?\n/)[0] || "";
    return /^"?explorer\.exe"?/i.test(first);
  } catch {
    return false;
  }
}

function waitForEnter(toStderr = false) {
  if (process.env.CI || !process.stdin.isTTY) return Promise.resolve();
  return new Promise((resolve) => {
    const stream = toStderr ? process.stderr : process.stdout;
    stream.write(prefersChinese() ? "\n  按回车关闭窗口..." : "\n  Press Enter to close...");
    const done = () => {
      process.stdin.pause();
      resolve();
    };
    process.stdin.resume();
    process.stdin.once("data", done);
    process.stdin.once("end", done);
  });
}

async function run(args) {
  const flags = args.flags;

  if (flags.version) {
    console.log(VERSION);
    return;
  }
  // A stdio server must not print a banner: stdout carries the protocol.
  if (flags.mcp) {
    const { serve } = await import("./mcp.mjs");
    await serve();
    return;
  }
  if (flags.installMenu) {
    if (flags.help) {
      console.log(HELP);
      return;
    }
    return installContextMenu();
  }
  if (flags.uninstallMenu) {
    if (flags.help) {
      console.log(HELP);
      return;
    }
    return uninstallContextMenu();
  }
  if (flags.help || (!args._.length && !flags.web && !flags.doctor && !flags.fix)) {
    console.log(HELP);
    return;
  }
  if (flags.doctor) return doctor();
  if (flags.fix) return fix();
  if (flags.web) return startWeb(flags.port);

  if (flags.to && flags.for) throw new Error("Use --to or --for, not both.");
  if ((flags.to || flags.for) && flags.crf !== undefined) {
    throw new Error("Use --to/--for or --crf, not both. A size target already decides the quality.");
  }
  const platform = flags.for ? platformFor(flags.for) : null;
  if (!flags.to && !platform && flags.crf === undefined) {
    // A file dropped on the executable arrives with no flags at all. Asking a
    // non-technical user to type a target is worse than picking the balanced
    // quality mode and saying so.
    flags.crf = 23;
    flags.implicitQuality = true;
  }
  if (flags.minVmaf !== undefined) {
    if (!flags.verify) throw new Error("--min-vmaf needs the quality check; remove --no-verify.");
    if (flags.dryRun) throw new Error("--min-vmaf needs an encode; remove --dry-run.");
  }
  if (flags.out && args._.length > 1) {
    throw new Error("--out only works with one input file. It would overwrite itself in a batch.");
  }

  const inputs = args._.map((file) => path.resolve(file));
  const targetBytes = platform ? platform.bytes : flags.to ? parseSize(flags.to) : null;
  const batch = inputs.length > 1;

  const results = [];
  let failed = 0;
  for (const input of inputs) {
    try {
      results.push(await processFile(input, flags, targetBytes, platform, batch));
    } catch (err) {
      if (err?.code === "HALFSIZE_INTERRUPTED") {
        if (!flags.json) console.error("\n  cancelled. The input file was not modified.\n");
        process.exit(130);
      }
      failed++;
      results.push({ input: { file: input }, error: err?.message || String(err) });
      if (!flags.json) console.error(`\n  x ${path.basename(input)}: ${err?.message || err}`);
      if (process.env.HALFSIZE_DEBUG) console.error(err?.stack);
    }
  }

  if (flags.json) {
    console.log(JSON.stringify(batch ? { files: results } : results[0], null, 2));
  } else if (batch && !flags.dryRun) {
    printBatch(results);
  }

  if (failed) process.exitCode = 1;
  else if (results.some((result) => result.qualityGate && !result.qualityGate.passed)) process.exitCode = 2;
}

async function processFile(input, flags, targetBytes, platform, batch) {
  if (!fs.existsSync(input)) throw new Error(`File not found: ${input}`);

  const info = await probe(input);

  if (targetBytes && targetBytes >= info.sizeBytes) {
    if (batch) {
      console.log(`\n  ${path.basename(input)} already fits (${bytes(info.sizeBytes)}), skipped.`);
    } else {
      console.log(`\n  This file is already ${bytes(info.sizeBytes)}, smaller than the ${bytes(targetBytes)} target.\n`);
    }
    return { input: { file: input, bytes: info.sizeBytes }, targetBytes, skipped: "already-smaller" };
  }

  const plan = planEncode(info, {
    targetBytes,
    crf: flags.crf,
    codec: flags.codec,
    preset: flags.preset,
    downscale: flags.downscale,
    audio: flags.audio,
  });

  const outPath = flags.out ? path.resolve(flags.out) : defaultOutput(input, flags, plan);
  if (flags.out && samePath(input, outPath)) {
    throw new Error("--out points at the input file. halfsize never overwrites the original; pick another name.");
  }

  if (!flags.json) printPlan(info, plan, flags, outPath, platform, !batch);

  if (flags.dryRun) {
    return {
      info,
      plan,
      out: outPath,
      targetBytes,
      dryRun: true,
    };
  }

  if (plan.infeasible && !flags.force) {
    const message = plan.warnings.find((w) => w.code === "infeasible")?.message;
    throw new Error(message || "This target is below the minimum for this duration.");
  }

  const progress = new Progress(Boolean(process.stdout.isTTY) && !flags.json, info.duration);
  let result;
  try {
    result = await encodeToSize(input, outPath, plan, info, (p) => progress.update(p));
  } finally {
    progress.finish();
  }

  let quality = { ssim: null, vmaf: null };
  if (flags.verify) {
    if (!flags.json) process.stdout.write(`  measuring quality `);
    quality = await measureQuality(input, outPath, info.duration, {
      sourceHdr: info.video.hdr,
      sourceTransfer: info.video.hdrTransfer || info.video.colorTransfer,
    });
    if (!flags.json) process.stdout.write(`\r${" ".repeat(40)}\r`);
  }

  const summary = {
    input: { file: input, bytes: info.sizeBytes, ...info.video, duration: info.duration },
    output: { file: outPath, bytes: result.outputBytes },
    targetBytes,
    accuracy: targetBytes ? result.outputBytes / targetBytes - 1 : null,
    ratio: info.sizeBytes / result.outputBytes,
    saved: info.sizeBytes - result.outputBytes,
    attempts: result.attempts,
    missedTarget: Boolean(result.missedTarget),
    plan,
    quality,
    qualityGate: qualityGate(quality, flags.minVmaf),
    verdict: verdict(quality),
    elapsedMs: result.elapsedMs,
  };

  if (!flags.json) printResult(summary, outPath, { promo: !batch });
  return summary;
}

function printBatch(results) {
  const done = results.filter((r) => r.output);
  const skipped = results.filter((r) => r.skipped);
  const errors = results.filter((r) => r.error);
  console.log("");
  if (done.length) {
    const before = done.reduce((sum, r) => sum + r.input.bytes, 0);
    const after = done.reduce((sum, r) => sum + r.output.bytes, 0);
    console.log(`  ${done.length} compressed   ${bytes(before)} -> ${bytes(after)}   ${ratio(before, after)} smaller`);
  }
  if (skipped.length) console.log(`  ${skipped.length} skipped (already under target)`);
  if (errors.length) console.log(`  ${errors.length} failed`);
  console.log("");
  if (done.length) printStarPrompt();
}

function defaultOutput(input, flags, plan) {
  const dir = path.dirname(input);
  const ext = path.extname(input);
  const base = path.basename(input, ext);
  const tag = flags.for
    ? String(flags.for).toLowerCase()
    : flags.to
      ? String(flags.to).replace(/\s+/g, "").toLowerCase()
      : `crf${flags.crf}`;
  return path.join(dir, `${base}.${tag}.mp4`);
}

function samePath(a, b) {
  const normalize = (p) => {
    const resolved = path.resolve(p);
    return process.platform === "win32" ? resolved.toLowerCase() : resolved;
  };
  return normalize(a) === normalize(b);
}

function line(label, value) {
  console.log(`  ${label.padEnd(10)} ${value}`);
}

function printPlan(info, plan, flags, outPath, platform, showHeader = true) {
  console.log("");
  if (showHeader) {
    console.log(`  halfsize ${VERSION}`);
    console.log("");
  }
  console.log(`  ${path.basename(info.file)}`);
  console.log(
    `  ${bytes(info.sizeBytes)}  ${duration(info.duration)}  ${info.video.width}x${info.video.height}  ${info.video.fps.toFixed(2)} fps  ${info.video.codec}`,
  );
  console.log("");
  if (plan.mode === "size") line("target", platform ? `${bytes(plan.targetBytes)}  (${platform.label})` : bytes(plan.targetBytes));
  else line("mode", `CRF ${plan.crf}`);
  if (flags.implicitQuality) {
    line("note", "no size target given, using quality mode. Add --to 20mb to hit a size.");
  }
  line(
    "plan",
    `${plan.label}  ${plan.width}x${plan.height}  ${plan.videoKbps ? bitrate(plan.videoKbps) : "auto"}  audio ${plan.audioKbps || 0} kbps  ${plan.twoPass ? "2-pass" : "1-pass"}`,
  );
  if (plan.downscaled) line("scale", `${info.video.width}x${info.video.height} -> ${plan.width}x${plan.height}`);
  if (plan.toneMap) line("hdr", `${info.video.hdrTransfer === "pq" ? "PQ" : "HLG"} -> SDR BT.709`);
  if (plan.mode === "size") {
    const est = estimateBytes(info, plan);
    line("estimate", `${bytes(est)}  (${ratio(info.sizeBytes, est)} smaller)`);
  }
  line("output", path.basename(outPath));
  for (const warning of plan.warnings) console.log(`  ! ${warning.message}`);
  console.log("");
}

class Progress {
  constructor(enabled, total) {
    this.enabled = enabled;
    this.total = total;
    this.lastPrint = 0;
    this.start = Date.now();
  }

  update({ ratio, speed, pass, passes }) {
    if (!this.enabled) return;
    const now = Date.now();
    if (now - this.lastPrint < 120 && ratio < 1) return;
    this.lastPrint = now;
    const width = 28;
    const filled = Math.max(0, Math.min(width, Math.round(ratio * width)));
    const bar = "=".repeat(filled) + (filled < width ? ">" : "") + " ".repeat(Math.max(0, width - filled - 1));
    const elapsed = (now - this.start) / 1000;
    const eta = ratio > 0.02 ? (elapsed / ratio) * (1 - ratio) : 0;
    const speedText = String(speed || "").replace("x", "");
    const passText = passes > 1 ? `pass ${pass}/2  ` : "";
    process.stdout.write(
      `\r  [${bar}] ${String(Math.round(ratio * 100)).padStart(3)}%  ${passText}${speedText ? `${speedText}x` : ""}  eta ${clock(eta)}   `,
    );
  }

  finish() {
    if (!this.enabled) return;
    process.stdout.write(`\r${" ".repeat(72)}\r`);
  }
}

function printResult(summary, outPath, { promo = true } = {}) {
  const accuracy =
    summary.accuracy === null ? "" : `${Math.abs(summary.accuracy * 100).toFixed(1)}% ${summary.accuracy > 0 ? "over" : "under"} target`;
  console.log(`  done in ${duration(summary.elapsedMs / 1000)}`);
  if (summary.attempts > 1) {
    console.log(`  re-encoded ${summary.attempts - 1} time${summary.attempts > 2 ? "s" : ""} to fit the target`);
  }
  console.log("");
  console.log(
    `  ${bytes(summary.input.bytes)}  ->  ${bytes(summary.output.bytes)}   ${ratio(summary.input.bytes, summary.output.bytes)} smaller   ${accuracy}`,
  );
  if (summary.quality.vmaf !== null || summary.quality.ssim !== null) {
    const parts = [];
    if (summary.quality.vmaf !== null) parts.push(`VMAF ${summary.quality.vmaf.toFixed(1)}`);
    if (summary.quality.ssim !== null) parts.push(`SSIM ${summary.quality.ssim.toFixed(3)}`);
    parts.push(summary.verdict.label);
    console.log(`  ${parts.join("   ")}`);
  }
  if (summary.qualityGate) {
    const gate = summary.qualityGate;
    const measured = gate.vmaf === null ? "VMAF unavailable" : `VMAF ${gate.vmaf.toFixed(1)}`;
    console.log(`  ${gate.passed ? "ok" : "x"}  quality gate: ${measured} ${gate.passed ? ">=" : "<"} ${gate.minVmaf}`);
  }
  console.log("");
  console.log(`  -> ${outPath}`);
  if (promo) printStarPrompt();
  else console.log("");
}

const SOURCE_LABEL = {
  env: "HALFSIZE_FFMPEG",
  sibling: "next to halfsize.exe",
  path: "system PATH",
  bundled: "bundled with halfsize",
  cache: "downloaded by halfsize --fix",
};

async function installContextMenu() {
  console.log("");
  console.log(`  halfsize ${VERSION}`);
  console.log("");
  if (process.platform !== "win32") {
    throw new Error("The right-click menu is Windows-only. On macOS and Linux, use the CLI or `halfsize --web`.");
  }
  if (!IS_SEA) {
    const script = launcherParts()[1] || "";
    // npx keeps packages in a cache that npm may prune. A menu entry pointing
    // there would work today and fail next month, so refuse instead.
    if (/[\\/]_npx[\\/]/i.test(script)) {
      throw new Error("This copy is running from npx's cache and will disappear. Install it first: npm install -g halfsize");
    }
  }

  const wasInstalled = menuInstalled();
  const result = installMenu();
  const labels = menuLabels();
  console.log(`  ${wasInstalled ? "updated" : "installed"}  right-click menu for ${result.extensions.join(" ")}`);
  console.log(`  actions    ${labels.items.map((item) => item.label).join(" / ")}`);
  console.log("  scope      current user only (HKCU); no administrator rights needed");
  console.log("");
  console.log(`  Right-click a video and choose "${labels.parent}".`);
  console.log('  Windows 11 keeps these entries under "Show more options".');
  console.log(`  Remove it with \`${selfCommand("--uninstall-menu")}\`.`);
  console.log("");

  try {
    const { resolveBinaries } = await import("./ffmpeg.mjs");
    await resolveBinaries();
  } catch {
    console.log(`  note: FFmpeg is not available yet. Run \`${selfCommand("--fix")}\` before using the menu.`);
    console.log("");
  }
}

async function uninstallContextMenu() {
  const result = uninstallMenu();
  console.log("");
  if (!result.removed) {
    console.log("  no halfsize right-click entries were installed.");
  } else {
    console.log(`  removed    ${result.extensions.join(" ")}`);
  }
  console.log("");
}

async function fix() {
  const { fixBinaries, humanBytes } = await import("./fix.mjs");
  const { findBinaries } = await import("./ffmpeg.mjs");

  console.log("");
  console.log(`  halfsize ${VERSION} fix`);
  console.log("");
  console.log(`  node       ${process.version}   ${process.platform} ${process.arch}`);

  const before = await findBinaries();
  if (before.ffmpeg && before.ffprobe) {
    console.log("");
    console.log(`  ffmpeg     ${before.ffmpeg}`);
    console.log(`  ffprobe    ${before.ffprobe}`);
    console.log(`  source     ${SOURCE_LABEL[before.source] || before.source}`);
    console.log("");
    console.log("  nothing to fix.");
    console.log("");
    return;
  }

  const missing = ["ffmpeg", "ffprobe"].filter((name) => !before[name]);
  const tty = Boolean(process.stdout.isTTY);
  const started = new Set();
  let line = "";

  const clear = () => {
    if (!line) return;
    process.stdout.write(`\r${" ".repeat(Math.max(line.length, 1))}\r`);
    line = "";
  };

  const log = (event, info) => {
    if (event === "progress") {
      if (tty) {
        const pct = info.total ? `${String(Math.floor((info.received / info.total) * 100)).padStart(3)}%` : "    ";
        line = `  ${info.name.padEnd(8)} downloading ${pct}  ${humanBytes(info.received)}`;
        process.stdout.write(`\r${line.padEnd(60)}`);
      } else if (!started.has(info.name)) {
        console.log(`  ${info.name.padEnd(8)} downloading`);
      }
      started.add(info.name);
      return;
    }
    if (event === "installed") {
      clear();
      let host = "";
      try {
        host = new URL(info.url).host;
      } catch {
        host = info.url;
      }
      console.log(`  ${info.name.padEnd(8)} ok  ${humanBytes(info.bytes)} from ${host}`);
    }
  };

  console.log("");
  try {
    const result = await fixBinaries({ log });
    clear();
    if (result.target.emulated) {
      console.log(`  note       no native build for ${process.arch}; using the ${result.target.arch} binary`);
    }
    console.log("");
    console.log(`  ffmpeg     ${result.found.ffmpeg}`);
    console.log(`  ffprobe    ${result.found.ffprobe}`);
    console.log("");
    console.log("  ready. Try it on any video:");
    console.log(`    ${selfCommand()} video.mp4 --to 20mb`);
    console.log("");
  } catch (err) {
    clear();
    console.error("");
    console.error(err?.message?.replace(/^/gm, "  ") || `  x ${err}`);
    console.error("");
    console.error("  If the download is blocked, use an FFmpeg you already have instead:");
    console.error("    Windows  winget install Gyan.FFmpeg");
    console.error("    macOS    brew install ffmpeg");
    console.error("    Linux    sudo apt install ffmpeg");
    console.error("");
    process.exitCode = 1;
  }
}

async function doctor() {
  const { resolveBinaries } = await import("./ffmpeg.mjs");
  const { execFile } = await import("node:child_process");
  const { promisify } = await import("node:util");
  const run = promisify(execFile);

  console.log("");
  console.log(`  halfsize ${VERSION} doctor`);
  console.log("");
  console.log(`  node       ${process.version}   ${process.platform} ${process.arch}${IS_SEA ? "   (bundled)" : ""}`);
  if (IS_SEA) {
    console.log(`  install    single executable ${process.execPath}`);
  } else {
    console.log(`  npm        ${process.env.npm_config_user_agent || "not running under npm/npx"}`.slice(0, 120));
  }

  let bins;
  try {
    bins = await resolveBinaries();
  } catch (err) {
    console.log("");
    console.log(err.message.replace(/^/gm, "  "));
    console.log("");
    process.exitCode = 1;
    return;
  }

  const { stdout } = await run(bins.ffmpeg, ["-version"]);
  console.log("");
  console.log(`  ffmpeg     ${bins.ffmpeg}`);
  console.log(`  ffprobe    ${bins.ffprobe}`);
  console.log(`  source     ${SOURCE_LABEL[bins.source] || bins.source}`);
  console.log(`  version    ${stdout.split("\n")[0].replace("ffmpeg version ", "")}`);

  let hasVmaf = null;
  try {
    const { stdout: encodersOut } = await run(bins.ffmpeg, ["-hide_banner", "-encoders"]);
    const encoders = ["libx264", "libx265", "h264_nvenc", "hevc_nvenc", "h264_qsv", "h264_amf"];
    console.log("");
    for (const name of encoders) {
      console.log(`  encoder   ${name.padEnd(12)} ${encodersOut.includes(name) ? "yes" : "no"}`);
    }
    const { stdout: filters } = await run(bins.ffmpeg, ["-hide_banner", "-filters"]);
    hasVmaf = /\blibvmaf\b/.test(filters);
    console.log(`  filter    ${"libvmaf".padEnd(12)} ${hasVmaf ? "yes" : "no"}`);
  } catch {
    // Encoder listing is a bonus; the version check above already proved FFmpeg runs.
  }

  console.log("");
  if (bins.source === "bundled") {
    console.log("  ready. No system FFmpeg install is needed.");
  } else if (bins.source === "sibling") {
    console.log("  ready. Using the FFmpeg that came in this download.");
  } else {
    console.log(`  ready. Using ${SOURCE_LABEL[bins.source] || bins.source}.`);
  }
  if (hasVmaf === false) {
    console.log("  note: this build has no libvmaf, so quality checks fall back to SSIM.");
    console.log("        A full build enables VMAF: https://ffmpeg.org/download.html");
  }
  console.log("");
}

async function startWeb(port) {
  const { resolveBinaries } = await import("./ffmpeg.mjs");
  try {
    await resolveBinaries();
  } catch (err) {
    console.error(`\n  x ${err.message}`);
    console.error("\n  Run `" + selfCommand("--fix") + "` to download FFmpeg, then try again.\n");
    process.exitCode = 1;
    return;
  }
  const { startServer } = await import("./server.mjs");
  const { url } = await startServer(Number.isInteger(port) ? { port } : {});
  console.log("");
  console.log(`  halfsize is running at ${url}`);
  console.log("  Drop a video in - nothing leaves this machine.");
  console.log("  Press Ctrl+C to stop.");
  console.log("");
  if (!process.env.HALFSIZE_NO_OPEN) openBrowser(url);
}

function openBrowser(url) {
  const [command, args] =
    process.platform === "win32"
      ? ["cmd", ["/c", "start", "", url]]
      : process.platform === "darwin"
        ? ["open", [url]]
        : ["xdg-open", [url]];
  try {
    const child = spawn(command, args, { detached: true, stdio: "ignore", windowsHide: true });
    child.on("error", () => {});
    child.unref();
  } catch {
    // The URL is already printed; opening a browser is a convenience.
  }
}
