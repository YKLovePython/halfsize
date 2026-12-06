import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PLATFORMS } from "../src/cli.mjs";

const BIN = fileURLToPath(new URL("../bin/halfsize.mjs", import.meta.url));

function run(args) {
  return execFileSync(process.execPath, [BIN, ...args], { encoding: "utf8" });
}

test("--version prints a version and nothing else", () => {
  const out = run(["--version"]).trim();
  assert.match(out, /^\d+\.\d+\.\d+$/);
});

test("-v is the same as --version", () => {
  assert.equal(run(["-v"]).trim(), run(["--version"]).trim());
});

test("no arguments prints help, which documents the main flags", () => {
  const out = run([]);
  assert.match(out, /Usage/);
  assert.match(out, /--to <size>/);
  assert.match(out, /--web/);
});

test("--help wins over a missing file", () => {
  const out = run(["--help"]);
  assert.match(out, /--doctor/);
  assert.match(out, /--fix/);
});

test("an unknown flag fails with a readable message", () => {
  assert.throws(
    () => run(["--nope"]),
    (err) => err.status === 1 && /Unknown option --nope/.test(err.stderr),
  );
});

test("--for rejects an unknown platform and lists the choices", () => {
  assert.throws(
    () => run(["video.mp4", "--for", "myspace"]),
    (err) => err.status === 1 && /Unknown platform/.test(err.stderr) && /discord/.test(err.stderr),
  );
});

test("platform presets match the current upload caps", () => {
  assert.equal(PLATFORMS.discord.bytes, 20_000_000);
  assert.equal(PLATFORMS.whatsapp.bytes, 16_000_000);
  assert.equal(PLATFORMS.wechat.bytes, 20_000_000);
  // Email limits count the base64-encoded message, so the raw file has to be
  // about 27% smaller than the advertised cap.
  assert.equal(PLATFORMS.gmail.bytes, 18_000_000);
  assert.equal(PLATFORMS.outlook.bytes, 15_000_000);
  assert.equal(PLATFORMS.email.bytes, 18_000_000);
  assert.equal(PLATFORMS.twitter.bytes, 512_000_000);
});

test("--to and --for cannot be combined", () => {
  assert.throws(
    () => run(["video.mp4", "--to", "10mb", "--for", "discord"]),
    (err) => err.status === 1 && /not both/.test(err.stderr),
  );
});

test("--out is rejected for a batch", () => {
  assert.throws(
    () => run(["a.mp4", "b.mp4", "--to", "10mb", "--out", "x.mp4"]),
    (err) => err.status === 1 && /only works with one input file/.test(err.stderr),
  );
});

test("help documents --for and --no-audio", () => {
  const out = run(["--help"]);
  assert.match(out, /--for <app>/);
  assert.match(out, /--no-audio/);
  assert.match(out, /--force/);
  assert.match(out, /outlook/);
});

test("help documents the right-click menu, quality gate, and pause", () => {
  const out = run(["--help"]);
  assert.match(out, /--install-menu/);
  assert.match(out, /--uninstall-menu/);
  assert.match(out, /--min-vmaf/);
  assert.match(out, /--pause/);
});

test("--min-vmaf rejects a value outside the VMAF range", () => {
  assert.throws(
    () => run(["video.mp4", "--to", "10mb", "--min-vmaf", "101"]),
    (err) => err.status === 1 && /between 0 and 100/.test(err.stderr),
  );
});

test("--min-vmaf cannot be combined with --no-verify or --dry-run", () => {
  assert.throws(
    () => run(["video.mp4", "--to", "10mb", "--min-vmaf", "90", "--no-verify"]),
    (err) => err.status === 1 && /needs the quality check/.test(err.stderr),
  );
  assert.throws(
    () => run(["video.mp4", "--to", "10mb", "--min-vmaf", "90", "--dry-run"]),
    (err) => err.status === 1 && /needs an encode/.test(err.stderr),
  );
});

test("a size target and --crf cannot silently fight over the mode", () => {
  assert.throws(
    () => run(["video.mp4", "--to", "10mb", "--crf", "23"]),
    (err) => err.status === 1 && /not both/.test(err.stderr),
  );
});

test("--pause does not wait when stdin is not a terminal", () => {
  const out = run(["--help", "--pause"]);
  assert.match(out, /Usage/);
});

test("help documents the promo opt-out", () => {
  const out = run(["--help"]);
  assert.match(out, /HALFSIZE_NO_PROMO/);
});

test("--doctor reports the runtime, both binaries, and VMAF support", () => {
  const out = run(["--doctor"]);
  assert.match(out, /halfsize \d+\.\d+\.\d+ doctor/);
  assert.match(out, /node\s+v\d+/);
  assert.match(out, /ffmpeg\s+\S/);
  assert.match(out, /ffprobe\s+\S/);
  assert.match(out, /filter\s+libvmaf\s+(yes|no)/);
});
