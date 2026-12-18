<p align="center">
  <img src="https://raw.githubusercontent.com/YKLovePython/halfsize/main/docs/card.webp" width="760" alt="halfsize: 23.2 MB to 1.99 MB, 12x smaller, VMAF 84.4">
</p>

<h1 align="center">halfsize</h1>

<p align="center">
  <b>Compress any video to any size. Keep the quality.</b>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/halfsize"><img alt="npm" src="https://img.shields.io/npm/v/halfsize?color=b6f36a"></a>
  <a href="https://www.npmjs.com/package/halfsize"><img alt="downloads" src="https://img.shields.io/npm/dt/halfsize?color=b6f36a"></a>
  <a href="LICENSE"><img alt="license" src="https://img.shields.io/badge/license-MIT-b6f36a"></a>
  <a href="https://github.com/YKLovePython/halfsize/actions/workflows/test.yml"><img alt="tests" src="https://github.com/YKLovePython/halfsize/actions/workflows/test.yml/badge.svg"></a>
  <img alt="node" src="https://img.shields.io/badge/node-%3E%3D18-b6f36a">
  <img alt="windows exe" src="https://img.shields.io/badge/windows-.exe%2C%20no%20node-b6f36a">
  <img alt="no upload" src="https://img.shields.io/badge/upload-none-b6f36a">
</p>

<p align="center">
  <a href="README.zh-CN.md">中文说明</a> ·
  <a href="https://YKLovePython.github.io/halfsize/">Website &amp; guides</a> ·
  <a href="https://github.com/YKLovePython/halfsize/discussions">Discussions</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#faq">FAQ</a>
</p>

<p align="center">
  <sub>Featured in <a href="https://www.ruanyifeng.com/blog/2026/11/weekly-issue-418.html">阮一峰《科技爱好者周刊》第 418 期</a></sub>
</p>

<p align="center">
  <b>New in 0.3.0:</b> Right-click any video on Windows to compress it to 20, 16 or 10 MB,
  or drop a file on <code>halfsize.exe</code> and it picks a quality target itself.
  <a href="https://github.com/YKLovePython/halfsize/releases/tag/v0.3.0">Release notes</a>
</p>

---

WeChat and Discord both stop at **20 MB**. Email is about the same.
So you open a video editor, guess a bitrate, export, look at the file size, export again,
and you still don't know how much worse the picture got.

`halfsize` turns that into one command:

```bash
npx halfsize wedding.mp4 --to 25mb
```

It works out the bitrate, picks a resolution that fits, encodes twice, then measures the result
with **SSIM** and **VMAF** so you can see what the compression cost.

```
  halfsize 0.3.0

  source.mp4
  23.2 MB  8s  1920x1080  30.00 fps  h264

  target     2.00 MB
  plan       H.264  960x540  1.81 Mbps  audio 128 kbps  2-pass
  scale      1920x1080 -> 960x540
  estimate   1.94 MB  (12x smaller)
  output     source.2mb.mp4

  measuring quality                                        done in 1s

  23.2 MB  ->  1.99 MB   12x smaller   0.4% under target
  VMAF 84.4   SSIM 0.968   slight softening

  -> C:\Videos\source.2mb.mp4
```

## Why this exists

Making a video smaller is easy. Making it land just under 20 MB, and telling you what that cost
in quality, is still done by hand.

- HandBrake works well, but you have to think in codecs, RF values and presets.
- Online compressors work until you remember you just uploaded a private video to a stranger.
- `ffmpeg` can do all of it. Nobody remembers the eleven flags, and almost nobody checks VMAF afterwards.

`halfsize` takes a target size and gives you back a quality score.

| | halfsize | HandBrake | Online compressors |
|---|---|---|---|
| Fit an exact size | ✅ one flag | manual bitrate math | usually re-encodes blindly |
| Tells you the quality cost | ✅ VMAF + SSIM | ❌ | ❌ |
| Your file stays on your machine | ✅ | ✅ | ❌ |
| Scriptable / CI friendly | ✅ CLI + JSON | ❌ GUI | ❌ |
| Learns a new UI | no | yes | yes |

## Quick start

### Windows, without Node.js

Download **[`halfsize-0.3.0-win-x64-full.zip`](https://github.com/YKLovePython/halfsize/releases/download/v0.3.0/halfsize-0.3.0-win-x64-full.zip)**
(82 MB, includes FFmpeg), unzip it anywhere, and run:

```bat
halfsize.exe video.mp4 --to 25mb
```

The smaller `halfsize-0.3.0-win-x64.zip` (33 MB) is the same program without FFmpeg:
run `halfsize --fix` once and it downloads FFmpeg into your user cache.

To add **Compress with halfsize** to the right-click menu, run `halfsize --install-menu` once.
It writes only per-user keys under `HKCU`, needs no administrator rights, and
`halfsize --uninstall-menu` removes them. You can also drag a video onto `halfsize.exe`:
with no size given it uses CRF 23, and the console stays open so you can read the result.

The executable is not code-signed, because a certificate costs money and this project is free.
Windows may show a SmartScreen warning on first launch.

### With Node.js

Requires [Node.js 18+](https://nodejs.org). FFmpeg is bundled on first install; if it cannot
be downloaded, `halfsize` uses your system install instead.

```bash
# compress to a size
npx halfsize video.mp4 --to 25mb

# or just name the app you are uploading to
npx halfsize video.mp4 --for discord

# several files in one go
npx halfsize clip1.mp4 clip2.mp4 clip3.mp4 --to 10mb

# smaller file, same quality budget
npx halfsize video.mp4 --to 10mb --codec h265

# quality-first mode when size does not matter
npx halfsize video.mp4 --crf 23

# preview the plan without encoding
npx halfsize video.mp4 --to 25mb --dry-run

# machine-readable, for scripts
npx halfsize video.mp4 --to 25mb --json
```

Install it globally if you will use it more than once:

```bash
npm install -g halfsize
```

### In CI

The same compression runs in GitHub Actions, and the quality report lands in the build log:

```yaml
- uses: YKLovePython/halfsize-action@v1
  with:
    files: artifacts/recording.mp4
    args: --to 20mb
```

[halfsize-action on the GitHub Marketplace](https://github.com/marketplace/actions/halfsize-compress-video-to-an-exact-size).

### The local web app

```bash
npx halfsize --web
```

Opens `http://127.0.0.1:4174`. Drag a video in, pick 20 MB / 16 MB / 5 MB or type your own
limit, and watch the encode. The file goes to a temporary folder **on your own machine**.
Nothing is sent anywhere.

<p align="center">
  <img src="https://raw.githubusercontent.com/YKLovePython/halfsize/main/docs/screenshot.webp" width="860" alt="halfsize local web app showing 23.2 MB compressed to 1.99 MB with VMAF 84.4">
</p>

After each run you can download a **share card** (the image at the top of this README) with the
real numbers on it.

Step-by-step guides with measured quality numbers:
[Discord 20 MB](https://YKLovePython.github.io/halfsize/discord/) ·
[WhatsApp 16 MB](https://YKLovePython.github.io/halfsize/whatsapp/) ·
[WeChat 20 MB](https://YKLovePython.github.io/halfsize/wechat/) ·
[email attachments](https://YKLovePython.github.io/halfsize/email/) ·
[X / Twitter](https://YKLovePython.github.io/halfsize/twitter/) ·
[any 20 MB limit](https://YKLovePython.github.io/halfsize/20mb/) ·
[FFmpeg target size](https://YKLovePython.github.io/halfsize/ffmpeg-compress-to-size/) ·
[compress without uploading](https://YKLovePython.github.io/halfsize/offline/).

### Which size do I need?

| Where it is going | The cap | Command |
|---|---|---|
| Discord (free) | 20 MB per file | `--for discord` |
| WeChat chat video | 20 MB | `--for wechat` |
| WhatsApp, sent as media | 16 MB | `--for whatsapp` |
| Gmail attachment | 25 MB message → 18 MB file | `--for gmail` |
| Outlook / corporate mail | 20 MB message → 15 MB file | `--for outlook` |
| X / Twitter | 512 MB | `--for twitter` |
| Anything else | whatever you type | `--to 700mb` |

The email rows are smaller on purpose. Base64 makes the attachment about 37% bigger than the
file, so an 18 MB MP4 is what fits in a 25 MB message. Caps change; `--to` always overrides the
preset. Full table, with what each cap counts and the measured VMAF at each size:
[size limits by platform](https://YKLovePython.github.io/halfsize/file-size-limits/) ·
[every target size explained](https://YKLovePython.github.io/halfsize/compress-video-to-size/) ·
[video size calculator](https://YKLovePython.github.io/halfsize/video-size-calculator/).

### Use it from an agent

The repo ships a skill in [`skills/halfsize/SKILL.md`](skills/halfsize/SKILL.md). Install it with
the [skills CLI](https://skills.sh) so Claude Code, Codex, Cursor, OpenCode and the rest pick it
up automatically:

```bash
npx skills add YKLovePython/halfsize
```

Or copy the folder into your agent's skills directory by hand (for Claude Code:
`.claude/skills/halfsize/`). Either way the agent can turn "make this fit in 25 MB" into a
compression plus a measured quality report, instead of guessing a bitrate.

If your client speaks MCP instead, halfsize is also a single-tool MCP server:

```json
{
  "mcpServers": {
    "halfsize": { "command": "npx", "args": ["-y", "halfsize", "--mcp"] }
  }
}
```

That gives the agent one tool, `compress_video(input, target, output?, codec?, verify?, minVmaf?)`,
backed by the same CLI and the same JSON report. It speaks stdio only; nothing listens on a port.
Per-client setup (Claude Code, Claude Desktop, Cursor, VS Code) is on
[MCP server](https://YKLovePython.github.io/halfsize/mcp/).

[![halfsize MCP server](https://glama.ai/mcp/servers/YKLovePython/halfsize/badges/score.svg)](https://glama.ai/mcp/servers/YKLovePython/halfsize)

The [Glama listing](https://glama.ai/mcp/servers/YKLovePython/halfsize) shows the tool schema and
the directory's quality score, and the server can be tried in a browser with the MCP Inspector.

npx runs straight from npm. If you would rather keep it in a container, the repo ships a
`Dockerfile`:

```bash
docker build -t halfsize https://github.com/YKLovePython/halfsize.git
docker run --rm -i -v "$PWD:/video" halfsize
```

The container reads and writes under `/video`, so run it from the folder that holds the
video. FFmpeg comes from the base image.

## How it works

1. Read duration, resolution, frame rate, audio bitrate, rotation and HDR metadata.
2. Work out the budget: target bytes × 8 ÷ duration, minus audio, minus a little for container
   overhead.
3. Pick a resolution. Walk a ladder from the source size down to 240p and take the largest rung
   whose pixels fit the budget at that codec's bits per pixel (H.264: 0.072, H.265: 0.045).
   A 12× shrink still looks reasonable because the encoder gets to spend its bits on fewer
   pixels, instead of keeping 4K and starving it.
4. Encode twice. Two-pass ABR with `libx264` or `libx265`. Pass one learns where the bits are
   needed; pass two spends them. Output is `yuv420p`, AAC audio, `+faststart`, and tagged
   `hvc1` for H.265 so it plays on Apple devices. HLG and PQ sources are tone-mapped to SDR
   BT.709 in the same pass; without that, 8-bit pixels keep their HDR tags and look grey.
5. Measure. Sample three points for SSIM and the midpoint for VMAF, then turn the numbers into
   a verdict.

```
VMAF ≥ 95  indistinguishable
VMAF ≥ 90  looks the same
VMAF ≥ 80  slight softening
VMAF ≥ 70  visible loss
below 70   clearly degraded
```

VMAF is Netflix's perceptual metric. It tracks human judgement much better than PSNR or a
bitrate number.

## What each size costs

Same 60-second 1080p clip, default settings, measured on a normal laptop:

| Target | Output | Resolution | Video bitrate | VMAF | Verdict |
|---|---|---|---|---|---|
| 20 MB | 19.45 MB | 1280×720 | 2.46 Mbps | 88.3 | slight softening |
| 16 MB | 15.59 MB | 960×540 | 1.94 Mbps | 84.8 | slight softening |
| 10 MB | 9.77 MB | 960×540 | 1.17 Mbps | 82.9 | slight softening |
| 5 MB | 4.93 MB | 640×360 | 0.55 Mbps | 72.0 | visible loss |

Source: 60 s, 1920×1080, 30 fps, 18 Mbps H.264 (136 MB). VMAF is measured against the
source at the midpoint, after scaling the output back up to the source resolution, so the
resolution drop counts. SSIM at three points. Real numbers move with content: a talking head
does much better than confetti.

At 20 MB the tool picked 720p on purpose. Sixty seconds of 1080p at 2.4 Mbps looks worse than
720p at the same bits. `--no-downscale` overrides that, and `--codec h265` buys roughly 30%
more quality at the same size if your player supports it.

### Reproduce the numbers

The table above came from one particular clip. `npm run benchmark` lets you check the method
on yours or on a generated one:

```bash
npm run benchmark
npm run benchmark -- --source myclip.mp4 --targets 20,10,5
```

It builds a fixed 30-second 720p source with FFmpeg, encodes it to 20, 16, 10 and 5 MB, and
prints the measured VMAF and SSIM using the same graph as the CLI. Nothing is uploaded and no
fixture lives in the repo. Absolute scores move with content, so compare rows within a run
rather than treating one clip's numbers as universal.

## CLI reference

```
halfsize <file> [options]

  --to <size>       Target size: 25mb, 700k, 1.5gb
  --for <app>       Target cap for discord, whatsapp, wechat, gmail, outlook, email, twitter
  --crf <n>         Quality mode instead of size mode (18 best, 23 balanced, 28 small)
  --codec <name>    h264 (default, maximum compatibility) or h265 (about 30% smaller)
  --preset <name>   ultrafast .. veryslow (default: medium)
  --out <file>      Output path
  --no-audio        Drop the audio track
  --no-verify       Skip SSIM/VMAF
  --no-downscale    Never reduce resolution (the target may then be missed)
  --force           Encode even when the target is below the minimum for this duration
  --min-vmaf <n>    Exit 2 when the measured VMAF is below n
  --json            Machine-readable result
  --dry-run         Print the plan, do not encode
  --pause           Keep the window open after the run (for drag and drop)
  --web             Start the local web app
  --port <n>        Port for the web app (default 4174)
  --install-menu    Add a right-click menu (Windows, current user)
  --uninstall-menu  Remove that menu
  --doctor          Show which FFmpeg and encoders were found
  --fix             Download FFmpeg when npm skipped it
  --mcp             Run as an MCP server on stdio (for AI agents)
  -h, --help        Help
  -v, --version     Version
```

Sizes accept `b`, `k`/`kb`, `m`/`mb`, `g`/`gb`, with or without a space. No unit means MB.

`--for` uses the current free-tier caps (checked November 2026): `discord` 20 MB,
`whatsapp` 16 MB, `wechat` 20 MB, `gmail`/`email` 18 MB, `outlook` 15 MB, `twitter`
512 MB. Email caps apply to the base64-encoded message, so an 18 MB file is the largest
that stays under Gmail's 25 MB. Caps change, so `--to` always overrides.

Exit codes: `0` success, `1` error, `2` quality gate failed, `130` cancelled. `--json` returns
the plan, the measured quality, and the target accuracy, which makes it easy to wrap in a script.

## Install notes

Needs Node.js 18 or newer. The first `npx` run downloads both the package and a
prebuilt FFmpeg, so it can pause for a minute. If you will use it more than once,
install it globally and skip that wait on every run:

```bash
npm install -g halfsize
halfsize video.mp4 --to 25mb
```

If `npx` keeps starting an old cached version, pin it: `npx halfsize@latest ...`.

`ffmpeg-static` downloads a prebuilt FFmpeg during `npm install`; FFprobe ships inside
`ffprobe-static`, so it needs no download. If you are behind a proxy or a TLS-inspecting
network, that download can silently fail and leave you with a CLI that starts but cannot
encode. One command repairs it, without reinstalling anything:

```bash
npx halfsize@latest --fix
```

`--fix` fetches the same published FFmpeg and FFprobe builds, checks each download against
the sha256 that `ffmpeg-static` published, and keeps them in a user-level cache
(`%LOCALAPPDATA%\halfsize\Cache\bin`, `~/Library/Caches/halfsize/bin`, or
`~/.cache/halfsize/bin`). Every later run, global or `npx`, finds them there. It tries GitHub
first and falls back to the npmmirror binary mirror, which is fast in mainland China.

Two alternatives if the download itself is blocked:

```bash
# use the npmmirror binary mirror (fast in mainland China)
FFMPEG_BINARIES_URL=https://registry.npmmirror.com/-/binary/ffmpeg-static npx halfsize video.mp4 --to 25mb

# or an FFmpeg already on disk
HALFSIZE_FFMPEG=/path/to/ffmpeg HALFSIZE_FFPROBE=/path/to/ffprobe npx halfsize video.mp4 --to 25mb
```

If npm says `unable to verify the first certificate`, a proxy or antivirus is inspecting
TLS. On Node 22.15+ use the system certificate store:

```powershell
$env:NODE_OPTIONS="--use-system-ca"; npx halfsize video.mp4 --to 25mb
```

A failed binary download no longer aborts the install: halfsize still starts and prints the
`--fix` command. On Windows, `winget install Gyan.FFmpeg` is enough. On macOS,
`brew install ffmpeg`. On Debian/Ubuntu, `sudo apt install ffmpeg`. Run
`npx halfsize --doctor` to see what was found.

## FAQ

**Does my video get uploaded? Can I compress a video offline?**
No. Compressing a video never touches the network, so it works offline. The only outbound
request halfsize ever makes is `--fix` downloading FFmpeg itself when npm skipped it. The web
app talks only to `127.0.0.1`, and uploaded files go to a temp directory that is deleted when
the process exits.

**How do I get a video under Discord's 20 MB limit?**
`npx halfsize clip.mp4 --for discord` targets the free-tier cap (20 MB as of late 2026) and
writes a normal MP4 that plays in Discord's preview. Long 1080p clips usually come out at 720p;
that resolution drop is what buys the size.

**WeChat says the video is too large. What now?**
`npx halfsize clip.mp4 --for wechat` targets the 20 MB chat-video cap. If you need it smaller
still, pass `--to 10mb` (or any size) instead.

**My video is too large to send. Which command should I run?**
Start with the limit of the place you are sending it: `npx halfsize clip.mp4 --for discord`
(20 MB), `--for whatsapp` (16 MB), `--for wechat` (20 MB), or `--for email` (18 MB). For any
other cap use `npx halfsize clip.mp4 --to 50mb`. The
[size limits table](https://YKLovePython.github.io/halfsize/file-size-limits/) lists every
preset, and the
[video size calculator](https://YKLovePython.github.io/halfsize/video-size-calculator/) works
out whether the duration fits.

**How many minutes of video fit in 20 MB?**
About two minutes at 1.2 Mbps, which is normal 720p. Five minutes only works at 400 kbps
(low-motion 540p), and ten minutes leaves 133 kbps, which is a slideshow rather than video.
Since 0.1.9 the tool does that arithmetic before encoding and reports the smallest size the
duration can hold, so you find out in a second instead of ten minutes.

**Why does my iPhone video turn grey after compressing?**
Because it is HDR. iPhone 12 and later record HLG by default, and older tools re-encode those
values as ordinary 8-bit video while keeping the HDR tag, so players show it flat and washed
out. halfsize detects HLG and PQ and converts to SDR BT.709 inside the same encode pass,
including the quality measurement, so the output looks like what you saw on the phone. On a
version before 0.1.9, upgrade instead of tuning bitrate.

**Why did it lower my resolution?**
Because 20 MB of 4K is not enough bits to look good. Lowering resolution and keeping the
bitrate per pixel sane almost always looks better than keeping 4K and starving it. Use
`--no-downscale` if you want to override that.

**Why is the output slightly under the target, not exactly on it?**
Container overhead and two-pass ABR both vary a little. `halfsize` aims about 3% under so it
never overshoots a hard platform cap. In the example above it landed 0.4% under.

**H.264 or H.265?**
H.264 plays everywhere, including old Android phones and browsers. H.265 is roughly 30% smaller
at the same quality but can be awkward in some editors and older hardware. Default is H.264.

**Does it work on Windows / macOS / Linux?**
Yes. It is plain Node.js and FFmpeg.

**Can I batch a folder?**
Yes. List the files, or let your shell expand them:

```bash
npx halfsize *.mp4 --to 25mb
```

Each file gets its own plan and verdict, a failure does not stop the rest, and `--json` returns
`{ "files": [ ... ] }`. `--out` is allowed only when there is a single input.

**Can I drag a video onto the .exe?**
On Windows, yes. Drop it on `halfsize.exe` and it compresses at CRF 23, then keeps the console
open so the result does not disappear. Add `--to 20mb` on a shortcut if you want a size instead.

**Can I use halfsize on Windows without installing Node.js?**
Yes. Download the `halfsize-0.3.0-win-x64-full.zip` file from the
[latest release](https://github.com/YKLovePython/halfsize/releases/latest) (it includes
FFmpeg), unzip it, then drag a video onto `halfsize.exe` or run
`halfsize.exe video.mp4 --to 20mb` in that folder. The smaller
`halfsize-0.3.0-win-x64.zip` downloads FFmpeg with `halfsize --fix` on first use.

**Can I add it to the right-click menu?**
Run `halfsize --install-menu` once. It adds per-user entries for MP4, MOV, MKV, AVI, WebM, M4V
and WMV under `HKCU`, with choices for 20, 16 and 10 MB plus CRF 23. No administrator prompt.
`halfsize --uninstall-menu` removes them. Windows 11 keeps classic verbs under "Show more options".

**Can I fail a build when quality drops?**
Yes. `--min-vmaf 93` measures the result and exits with code `2` if VMAF is below 93. A build
without `libvmaf` fails the gate rather than passing without evidence.

**Why "halfsize"?**
Because the answer to "how much smaller will it get?" is usually "about half, or a lot more
than half". The tool reports the real number either way.

## Roadmap

- Hardware encoding (NVENC / QSV / VideoToolbox) as an opt-in fast path
- A folder watcher that compresses new files as they appear
- Subtitle and multiple audio track passthrough
- AV1 (`libsvtav1`) when the source is already AV1-friendly

If you want one of these, open an issue or start a thread in
[GitHub Discussions](https://github.com/YKLovePython/halfsize/discussions) and say which. Pull
requests are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md).

## Development

```bash
git clone https://github.com/YKLovePython/halfsize.git
cd halfsize
npm install
npm test
npm run benchmark
node bin/halfsize.mjs --web
```

The test suite includes a real end-to-end encode: it generates a clip with FFmpeg, compresses
it to a target, probes the output, and asserts the size and SSIM. No fixtures in the repo.

## License

MIT.

See [CHANGELOG.md](CHANGELOG.md) for what changed.

---

If `halfsize` saved you a guess, a star helps the next person find it.
