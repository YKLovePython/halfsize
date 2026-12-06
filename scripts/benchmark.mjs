// A reproducible version of the quality table in the README.
//
// The point is not to publish a flattering number. It is to let anyone run the
// same method on their own machine: generate a fixed source, encode it to the
// same targets, and measure with the same VMAF/SSIM graph the CLI uses. Absolute
// scores depend on the clip, so the synthetic source here is deliberately
// detailed rather than easy.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { bytes, duration } from "../src/human.mjs";
import { probe } from "../src/probe.mjs";
import { planEncode } from "../src/plan.mjs";
import { encodeToSize } from "../src/encode.mjs";
import { measureQuality, verdict } from "../src/quality.mjs";
import { resolveBinaries } from "../src/ffmpeg.mjs";

const DEFAULT_TARGETS = [20, 16, 10, 5];
const HELP = `
  npm run benchmark -- [options]

  Encodes a generated 30s 720p clip to several target sizes and prints the
  measured VMAF and SSIM for each one.

  --source <file>     Benchmark a real clip instead of the generated source
  --targets <list>    Comma-separated MB targets (default: 20,16,10,5)
  --duration <sec>    Length of the generated source (default: 30)
  --preset <name>     x264 preset (default: medium)
  --codec <name>      h264 or h265 (default: h264)
  --json              Machine-readable output; no table
  --keep              Keep the generated source and encoded files
  -h, --help          This help
`;

function parse(argv) {
  const options = {
    targets: DEFAULT_TARGETS,
    duration: 30,
    preset: "medium",
    codec: "h264",
    json: false,
    keep: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const value = () => {
      const next = argv[++i];
      if (next === undefined || next.startsWith("-")) throw new Error(`Missing value for ${arg}.`);
      return next;
    };
    if (arg === "-h" || arg === "--help") options.help = true;
    else if (arg === "--json") options.json = true;
    else if (arg === "--keep") options.keep = true;
    else if (arg === "--source") options.source = path.resolve(value());
    else if (arg === "--preset") options.preset = value();
    else if (arg === "--codec") options.codec = value();
    else if (arg === "--duration") {
      const n = Number(value());
      if (!Number.isFinite(n) || n <= 0) throw new Error("--duration needs a positive number of seconds.");
      options.duration = n;
    } else if (arg === "--targets") {
      const list = value()
        .split(",")
        .map((part) => Number(part.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);
      if (!list.length) throw new Error("--targets needs at least one size in MB, for example 20,10,5.");
      options.targets = list;
    } else {
      throw new Error(`Unknown option ${arg}.`);
    }
  }
  return options;
}

function generateSource(ffmpeg, file, seconds) {
  execFileSync(
    ffmpeg,
    [
      "-hide_banner", "-loglevel", "error", "-y",
      "-f", "lavfi", "-i", "testsrc2=size=1280x720:rate=30",
      "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000",
      "-t", String(seconds),
      // CRF 12 keeps the source well above the largest target, so every row is
      // a real reduction rather than an upscale in a smaller container.
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "12",
      "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "160k",
      file,
    ],
    { windowsHide: true, stdio: "ignore", timeout: 300_000 },
  );
}

function percent(value) {
  return `${value >= 0 ? "+" : ""}${(value * 100).toFixed(1)}%`;
}

function log(text) {
  process.stderr.write(`  ${text}\n`);
}

async function main(argv) {
  const options = parse(argv);
  if (options.help) {
    console.log(HELP);
    return;
  }

  const { ffmpeg } = await resolveBinaries();
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "halfsize-bench-"));
  const source = options.source || path.join(work, "source.mp4");
  const keep = options.keep;

  try {
    if (!options.source) {
      log(`generating ${options.duration}s 1280x720 source...`);
      generateSource(ffmpeg, source, options.duration);
    }

    const info = await probe(source);
    if (!options.json) {
      console.log("");
      console.log("  halfsize benchmark");
      console.log("");
      console.log(`  source     ${path.basename(source)}  ${bytes(info.sizeBytes)}  ${duration(info.duration)}  ${info.video.width}x${info.video.height}  ${info.video.fps.toFixed(2)} fps`);
      console.log(`  codec      ${options.codec}  preset ${options.preset}`);
      console.log("  quality    SSIM at 3 points, VMAF at the midpoint, same graph as the CLI");
      console.log("");
    }

    const rows = [];
    for (const mb of options.targets) {
      const targetBytes = Math.round(mb * 1_000_000);
      if (targetBytes >= info.sizeBytes) {
        log(`skipping ${mb} MB: the source is only ${bytes(info.sizeBytes)}`);
        continue;
      }

      log(`encoding ${mb} MB...`);
      const plan = planEncode(info, {
        targetBytes,
        codec: options.codec,
        preset: options.preset,
      });
      const output = path.join(work, `out-${mb}mb.mp4`);
      const result = await encodeToSize(source, output, plan, info);
      log(`measuring ${mb} MB...`);
      const quality = await measureQuality(source, output, info.duration);
      rows.push({
        targetMB: mb,
        targetBytes,
        outputBytes: result.outputBytes,
        accuracy: result.outputBytes / targetBytes - 1,
        width: plan.width,
        height: plan.height,
        attempts: result.attempts,
        vmaf: quality.vmaf,
        ssim: quality.ssim,
        verdict: verdict(quality),
        elapsedMs: result.elapsedMs,
      });
      log(`${mb} MB done: ${bytes(result.outputBytes)}  VMAF ${quality.vmaf === null ? "-" : quality.vmaf.toFixed(1)}`);
    }

    if (options.json) {
      console.log(JSON.stringify({ source: { file: source, bytes: info.sizeBytes, duration: info.duration }, codec: options.codec, preset: options.preset, rows }, null, 2));
      return;
    }

    if (!rows.length) {
      console.log("  No target was smaller than the source. Try smaller --targets values.");
      console.log("");
      return;
    }

    console.log("");
    console.log("  target    output    accuracy   resolution   VMAF    SSIM     verdict");
    for (const row of rows) {
      const target = `${row.targetMB} MB`.padEnd(8);
      const output = bytes(row.outputBytes).padEnd(9);
      const accuracy = percent(row.accuracy).padEnd(10);
      const resolution = `${row.width}x${row.height}`.padEnd(12);
      const vmaf = (row.vmaf === null ? "-" : row.vmaf.toFixed(1)).padEnd(7);
      const ssim = (row.ssim === null ? "-" : row.ssim.toFixed(3)).padEnd(8);
      console.log(`  ${target}  ${output} ${accuracy} ${resolution} ${vmaf} ${ssim} ${row.verdict.label}`);
    }
    console.log("");
    console.log("  Absolute scores depend on the source. Compare rows, not clips.");
    if (keep) console.log(`  Files kept in ${work}`);
    console.log("");
  } finally {
    if (!keep) fs.rmSync(work, { recursive: true, force: true });
  }
}

main(process.argv.slice(2)).catch((err) => {
  console.error(`\n  x ${err?.message || err}`);
  if (process.env.HALFSIZE_DEBUG) console.error(err?.stack);
  process.exitCode = 1;
});
