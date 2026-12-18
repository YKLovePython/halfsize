<p align="center">
  <img src="https://raw.githubusercontent.com/YKLovePython/halfsize/main/docs/card.webp" width="760" alt="halfsize：23.2 MB 压缩到 1.99 MB，小了 12 倍，VMAF 84.4">
</p>

<h1 align="center">halfsize</h1>

<p align="center">
  <b>把任何视频压缩成任意大小，并且画质不变。</b>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/halfsize"><img alt="npm" src="https://img.shields.io/npm/v/halfsize?color=b6f36a"></a>
  <a href="https://www.npmjs.com/package/halfsize"><img alt="downloads" src="https://img.shields.io/npm/dt/halfsize?color=b6f36a"></a>
  <a href="LICENSE"><img alt="license" src="https://img.shields.io/badge/license-MIT-b6f36a"></a>
  <a href="https://github.com/YKLovePython/halfsize/actions/workflows/test.yml"><img alt="tests" src="https://github.com/YKLovePython/halfsize/actions/workflows/test.yml/badge.svg"></a>
  <img alt="node" src="https://img.shields.io/badge/node-%3E%3D18-b6f36a">
  <img alt="windows exe" src="https://img.shields.io/badge/windows-.exe%EF%BC%8C%E4%B8%8D%E7%94%A8%20node-b6f36a">
  <img alt="no upload" src="https://img.shields.io/badge/%E4%B8%8D%E4%B8%8A%E4%BC%A0-%E6%9C%AC%E5%9C%B0-b6f36a">
</p>

<p align="center">
  <a href="README.md">English</a> ·
  <a href="https://YKLovePython.github.io/halfsize/zh/">官网与教程</a> ·
  <a href="https://github.com/YKLovePython/halfsize/discussions">讨论区</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#它怎么工作">它怎么工作</a> ·
  <a href="#常见问题">常见问题</a>
</p>

<p align="center">
  <sub>已被 <a href="https://www.ruanyifeng.com/blog/2026/11/weekly-issue-418.html">阮一峰《科技爱好者周刊》第 418 期</a> 收录</sub>
</p>

<p align="center">
  <b>0.3.0 更新：</b>Windows 上右键任意视频，就能直接压到 20、16 或 10 MB；
  把文件拖到 <code>halfsize.exe</code> 上，它会自己选一个画质档。
  <a href="https://github.com/YKLovePython/halfsize/releases/tag/v0.3.0">更新说明</a>
</p>

---

微信和 Discord 都只让发 **20 MB**，邮件也差不多。
你打开剪辑软件，猜一个码率，导出，看一眼大小，再导一次，最后还是不知道画质掉了多少。

`halfsize` 把这件事变成一行命令：

```bash
npx halfsize 婚礼.mp4 --to 25mb
```

它自己算码率、挑一个塞得下的分辨率、做两遍编码，最后用 **SSIM** 和 **VMAF** 测一遍，
把压缩的代价写成数字。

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

## 为什么做这个

把视频压小不难。难的是刚好卡在 20 MB，还知道压完画质掉了多少。这件事现在还得手动做。

- HandBrake 很好用，但你要先弄懂编码器、RF 值、preset 这些词。
- 在线压缩站也能用，直到你想起自己刚把私人视频传给了陌生人。
- `ffmpeg` 当然做得到。只是没人记得那 11 个参数，而且几乎没人压完再测一遍 VMAF。

`halfsize` 你只要给一个目标大小，它给你一个画质分数。

| | halfsize | HandBrake | 在线压缩 |
|---|---|---|---|
| 精确压到指定大小 | ✅ 一个参数 | 要自己算码率 | 通常只是盲压 |
| 告诉你画质代价 | ✅ VMAF + SSIM | ❌ | ❌ |
| 文件留在本机 | ✅ | ✅ | ❌ |
| 能写进脚本 / CI | ✅ CLI + JSON | ❌ 图形界面 | ❌ |
| 需要重新学一套界面 | 不用 | 要 | 要 |

## 快速开始

### Windows：不需要 Node.js

下载 **[`halfsize-0.3.0-win-x64-full.zip`](https://github.com/YKLovePython/halfsize/releases/download/v0.3.0/halfsize-0.3.0-win-x64-full.zip)**
（82 MB，已包含 FFmpeg），解压到任意目录，然后：

```bat
halfsize.exe 视频.mp4 --to 25mb
```

另有 `halfsize-0.3.0-win-x64.zip`（33 MB），同一个程序但不带 FFmpeg。
第一次运行 `halfsize --fix`，它会把 FFmpeg 下到你的用户缓存里。

想把「用 halfsize 压缩」加进右键菜单，运行一次 `halfsize --install-menu`。它只写 `HKCU`
下的当前用户键，不需要管理员权限；`halfsize --uninstall-menu` 就能删掉。也可以直接把视频
拖到 `halfsize.exe` 上：没写大小就按 CRF 23 压，窗口会停住让你看结果。

这个 exe 没有代码签名，因为证书要钱，项目是免费的。Windows 首次运行可能弹 SmartScreen 提示。

### 有 Node.js 的话

需要 [Node.js 18+](https://nodejs.org)。首次安装会下载 FFmpeg；下载失败时会自动使用你系统里已有的 FFmpeg。

```bash
# 压到指定大小
npx halfsize video.mp4 --to 25mb

# 或者直接说你要传到哪里
npx halfsize video.mp4 --for discord

# 一次压好几个
npx halfsize clip1.mp4 clip2.mp4 clip3.mp4 --to 10mb

# 更小的文件，H.265
npx halfsize video.mp4 --to 10mb --codec h265

# 不在乎大小，只想要好画质
npx halfsize video.mp4 --crf 23

# 只看方案，不真的压
npx halfsize video.mp4 --to 25mb --dry-run

# 给脚本用的 JSON
npx halfsize video.mp4 --to 25mb --json
```

常用的话装到全局：

```bash
npm install -g halfsize
```

### 在 CI 里跑

同一套压缩可以直接放进 GitHub Actions，画质报告留在构建日志里：

```yaml
- uses: YKLovePython/halfsize-action@v1
  with:
    files: artifacts/recording.mp4
    args: --to 20mb
```

[halfsize-action 的 Marketplace 页面](https://github.com/marketplace/actions/halfsize-compress-video-to-an-exact-size)。

### 本地网页版

```bash
npx halfsize --web
```

打开 `http://127.0.0.1:4174`，把视频拖进去，选 20 MB / 16 MB / 5 MB，或者自己输入一个数，
然后看着它压。文件只会写进**你自己电脑**的临时目录，不会发到任何地方。

<p align="center">
  <img src="https://raw.githubusercontent.com/YKLovePython/halfsize/main/docs/screenshot.webp" width="860" alt="halfsize 本地网页版：23.2 MB 压缩到 1.99 MB，VMAF 84.4">
</p>

每次压完可以生成一张**分享图**（就是本文最上面那张），上面是这次真实的数字。

附实测画质的分平台教程：
[微信 20 MB](https://YKLovePython.github.io/halfsize/zh/wechat/) ·
[任意 20 MB 限制](https://YKLovePython.github.io/halfsize/zh/20mb/) ·
[邮件附件](https://YKLovePython.github.io/halfsize/zh/email/) ·
[X / Twitter](https://YKLovePython.github.io/halfsize/zh/twitter/) ·
[ffmpeg 指定大小](https://YKLovePython.github.io/halfsize/zh/ffmpeg-compress-to-size/) ·
[Discord 20 MB](https://YKLovePython.github.io/halfsize/discord/) ·
[WhatsApp 16 MB](https://YKLovePython.github.io/halfsize/whatsapp/) ·
[本地压缩不上传](https://YKLovePython.github.io/halfsize/zh/offline/)。

### 我该压到多少？

| 发到哪里 | 上限 | 命令 |
|---|---|---|
| Discord（免费档） | 每个文件 20 MB | `--for discord` |
| 微信聊天视频 | 20 MB | `--for wechat` |
| WhatsApp（当媒体发） | 16 MB | `--for whatsapp` |
| Gmail 附件 | 整封 25 MB → 文件 18 MB | `--for gmail` |
| Outlook / 企业邮箱 | 整封 20 MB → 文件 15 MB | `--for outlook` |
| X / Twitter | 512 MB | `--for twitter` |
| 其他 | 你自己写 | `--to 700mb` |

邮件那两行故意更小。base64 会让附件比文件大约 37%，所以 25 MB 的邮件里塞得进的是一个 18 MB 的 MP4。
平台上限会变，`--to` 永远能覆盖预设。完整的表，包括每个上限到底算的是什么、每一档的实测 VMAF：
[各平台文件大小上限](https://YKLovePython.github.io/halfsize/zh/file-size-limits/) ·
[每个目标大小能装什么](https://YKLovePython.github.io/halfsize/zh/compress-video-to-size/) ·
[视频大小计算器](https://YKLovePython.github.io/halfsize/zh/video-size-calculator/)。

### 给 agent 用

仓库里带了 [`skills/halfsize/SKILL.md`](skills/halfsize/SKILL.md)。用 [skills CLI](https://skills.sh)
一条命令装好，Claude Code、Codex、Cursor、OpenCode 等都能直接用：

```bash
npx skills add YKLovePython/halfsize
```

也可以手动把整个文件夹放进 agent 技能目录（Claude Code 是 `.claude/skills/halfsize/`）。
装好之后，agent 就能把「把这个视频压到 25 MB」变成一次压缩加一份画质报告，而不是瞎猜码率。

如果你的客户端用的是 MCP，halfsize 本身也是一个单工具的 MCP 服务器：

```json
{
  "mcpServers": {
    "halfsize": { "command": "npx", "args": ["-y", "halfsize", "--mcp"] }
  }
}
```

它只暴露一个工具 `compress_video(input, target, output?, codec?, verify?, minVmaf?)`，底下跑的是同一个
CLI、同一份 JSON 报告。纯 stdio，不开端口、不起后台服务。各客户端的配置（Claude Code、
Claude Desktop、Cursor、VS Code）见 [MCP 服务器](https://YKLovePython.github.io/halfsize/zh/mcp/)。

[![halfsize MCP server](https://glama.ai/mcp/servers/YKLovePython/halfsize/badges/score.svg)](https://glama.ai/mcp/servers/YKLovePython/halfsize)

[Glama 上的条目](https://glama.ai/mcp/servers/YKLovePython/halfsize)里有工具 schema 和目录给出的质量分，
也可以直接在浏览器里用 MCP Inspector 试。

npx 直接从 npm 运行。想放在容器里的话，仓库里有 `Dockerfile`：

```bash
docker build -t halfsize https://github.com/YKLovePython/halfsize.git
docker run --rm -i -v "$PWD:/video" halfsize
```

容器只读写 `/video`，所以在放着视频的目录里运行。FFmpeg 由基础镜像提供。

## 它怎么工作

1. 读取时长、分辨率、帧率、音频码率、旋转信息、HDR 标记。
2. 算预算：目标字节 × 8 ÷ 时长，减掉音频，再留一点容器开销。
3. 选分辨率。从原分辨率开始，沿 2160p 到 240p 的阶梯往下走，挑「按这个编码器的每像素比特数
   （H.264 0.072 bpp，H.265 0.045 bpp）刚好塞得下」的最大一档。12 倍压缩还能看，靠的就是这一步：
   让编码器把有限的比特花在更少的像素上，而不是硬撑 4K。
4. 压两遍。`libx264` 或 `libx265` 两遍 ABR。第一遍找出哪里需要比特，第二遍把比特花在那里。
   输出 `yuv420p`、AAC 音频、`+faststart`，H.265 额外打 `hvc1` 标签，保证苹果设备能播。
   HLG/PQ 片源会在同一次编码里转成 SDR BT.709；不转的话，8-bit 像素还带着 HDR 标签，播出来就发灰。
5. 测量。取三个点算 SSIM，中间点算 VMAF，再把数字换成一句结论。

```
VMAF ≥ 95  几乎看不出差别
VMAF ≥ 90  看起来一样
VMAF ≥ 80  轻微变软
VMAF ≥ 70  能看出损失
低于 70    明显变差
```

VMAF 是 Netflix 提出的感知质量指标，比 PSNR 或「码率多少」更接近人眼判断。

## 各档大小到底损失多少画质

同一个 60 秒 1080p 视频，默认设置，在普通笔记本上实测：

| 目标 | 输出 | 分辨率 | 视频码率 | VMAF | 结论 |
|---|---|---|---|---|---|
| 20 MB | 19.45 MB | 1280×720 | 2.46 Mbps | 88.3 | 轻微变软 |
| 16 MB | 15.59 MB | 960×540 | 1.94 Mbps | 84.8 | 轻微变软 |
| 10 MB | 9.77 MB | 960×540 | 1.17 Mbps | 82.9 | 轻微变软 |
| 5 MB | 4.93 MB | 640×360 | 0.55 Mbps | 72.0 | 能看出损失 |

源片：60 秒、1920×1080、30fps、18 Mbps H.264（136 MB）。VMAF 在中间点对着源片测量，
测量前会把输出放大回源分辨率，所以降分辨率的损失也算在里面；SSIM 取三个采样点。实际数字会随内容变化：新闻口播会好很多，满屏彩纸会差很多。

20 MB 这一档是故意降到 720p 的：60 秒 1080p 只给 2.4 Mbps，不如把同样的比特给 720p。
想强制保分辨率就加 `--no-downscale`；播放器支持的话，`--codec h265` 能在同尺寸下多换约 30% 画质。

### 自己复现这些数字

上面的表来自某一个具体的视频。`npm run benchmark` 让你在同一个方法下测自己的视频，或者测一段生成的素材：

```bash
npm run benchmark
npm run benchmark -- --source 我的视频.mp4 --targets 20,10,5
```

它用 FFmpeg 生成一段固定的 30 秒 720p 素材，分别压到 20、16、10、5 MB，再用和命令行完全相同的
VMAF/SSIM 流程测量并打印表格。不上传任何东西，仓库里也不放素材。分数会随内容变化，所以同一次运行里
横向比较各档，别把某一段素材的分数当成通用结论。

## 命令行参数

```
halfsize <file> [options]

  --to <size>       目标大小：25mb、700k、1.5gb
  --for <app>       按平台上限：discord、whatsapp、wechat、gmail、outlook、email、twitter
  --crf <n>         质量模式，不按大小（18 最好，23 均衡，28 更小）
  --codec <name>    h264（默认，兼容性最好）或 h265（大约再小 30%）
  --preset <name>   ultrafast .. veryslow（默认 medium）
  --out <file>      输出路径
  --no-audio        去掉音轨
  --no-verify       跳过 SSIM/VMAF 检测
  --no-downscale    绝不降分辨率（可能会压不到目标）
  --force           目标低于该时长的最小值时仍然编码
  --min-vmaf <n>    测得 VMAF 低于 n 时以退出码 2 结束
  --json            机器可读结果
  --dry-run         只打印方案，不编码
  --pause           运行完停住窗口（拖拽启动时用）
  --web             启动本地网页版
  --port <n>        网页版端口（默认 4174）
  --install-menu    添加右键菜单（Windows，当前用户）
  --uninstall-menu  删除右键菜单
  --doctor          查看找到的 FFmpeg 和编码器
  --fix             在 npm 没下到 FFmpeg 时补下载
  --mcp             以 MCP 服务器方式运行（stdio，给 AI agent 用）
  -h, --help        帮助
  -v, --version     版本
```

大小支持 `b`、`k`/`kb`、`m`/`mb`、`g`/`gb`，中间可以有空格。不写单位按 MB 算。

`--for` 用的是当前免费档上限（2026 年 11 月核对）：`discord` 20 MB、`whatsapp` 16 MB、
`wechat` 20 MB、`gmail`/`email` 18 MB、`outlook` 15 MB、`twitter` 512 MB。邮件的上限算的是
base64 编码后的整封邮件，所以 18 MB 的文件才是 Gmail 25 MB 限制下真正塞得进去的大小。
平台上限会变，写死不如随时用 `--to` 覆盖。

退出码：`0` 成功，`1` 出错，`2` 画质闸门未通过，`130` 取消。`--json` 会返回方案、画质测量和目标误差，方便包进脚本。

## 安装说明

需要 Node.js 18 或更高版本。第一次 `npx` 会同时下载包和一个预编译的 FFmpeg，可能要等一会儿。
如果你会反复用，直接全局安装，之后每次启动都不用再等：

```bash
npm install -g halfsize
halfsize video.mp4 --to 25mb
```

如果 `npx` 总是启动旧缓存，用 `npx halfsize@latest ...` 指定最新版。

`ffmpeg-static` 会在 `npm install` 时下载预编译的 FFmpeg；`ffprobe` 随包附带，不用下载。如果这一步
因为代理、拦截 TLS 的杀毒软件或镜像问题**静默失败**，你会得到一个能启动、一压就报错、重装也修不好的
命令行。一条命令就能补上，不用重装任何东西：

```bash
npx halfsize@latest --fix
```

`--fix` 拉的是同一份官方二进制，每个下载都用 `ffmpeg-static` 发布时公布的 sha256 校验，然后放进
用户级缓存目录（`%LOCALAPPDATA%\halfsize\Cache\bin`、`~/Library/Caches/halfsize/bin` 或
`~/.cache/halfsize/bin`）。之后不管全局安装还是 `npx`，都会自动找到它。它先试 GitHub，失败再退到
npmmirror 二进制镜像（大陆很快）。

如果连下载本身都被拦，还有两条路：

```bash
# 让 ffmpeg-static 从 npmmirror 镜像取二进制
FFMPEG_BINARIES_URL=https://registry.npmmirror.com/-/binary/ffmpeg-static npx halfsize 视频.mp4 --to 25mb

# 或者用你已有的 FFmpeg
HALFSIZE_FFMPEG=/path/to/ffmpeg HALFSIZE_FFPROBE=/path/to/ffprobe npx halfsize 视频.mp4 --to 25mb
```

如果 npm 报 `unable to verify the first certificate`，说明代理或杀毒软件在拦截 TLS。
Node 22.15 以上可以改用系统证书库：

```powershell
$env:NODE_OPTIONS="--use-system-ca"; npx halfsize 视频.mp4 --to 25mb
```

FFmpeg 下载失败**不会再让整个安装失败**：`halfsize` 仍会装上，运行时会直接打印 `--fix` 那条命令。
已经装过系统 FFmpeg 的话，`halfsize` 会优先用它，连这一步都可以跳过。
Windows 上 `winget install Gyan.FFmpeg` 就够了；macOS 用 `brew install ffmpeg`；
Debian/Ubuntu 用 `sudo apt install ffmpeg`。

## 常见问题

**视频会被上传吗？可以离线压缩吗？**
不会。压缩过程完全不联网，离线也能用。`halfsize` 唯一会发出的外部请求是 `--fix` 在 npm 漏下二进制时去取
FFmpeg 本身。网页版只和 `127.0.0.1` 通信，上传的文件放在临时目录，进程退出就删掉。

**Discord 发不出去，怎么压到 20 MB？**
`npx halfsize 视频.mp4 --for discord` 会按免费档上限（2026 年底是 20 MB）压，输出就是普通 MP4，
Discord 预览能直接播。长一点的 1080p 视频通常会降到 720p，尺寸就是靠这一步省出来的。

**微信提示视频太大怎么办？**
`npx halfsize 视频.mp4 --for wechat` 会按微信聊天视频的 20 MB 上限压。还想更小就换成
`--to 10mb`（或者任意大小）。

**视频太大发不出去，该运行哪条命令？**
先按发送平台的上限来：`npx halfsize 视频.mp4 --for discord`（20 MB）、
`--for whatsapp`（16 MB）、`--for wechat`（20 MB）或 `--for email`（18 MB）。别的上限直接用
`npx halfsize 视频.mp4 --to 50mb`。完整的预设见
[各平台文件大小上限](https://YKLovePython.github.io/halfsize/zh/file-size-limits/)，
时长和码率能不能装下可以用
[视频大小计算器](https://YKLovePython.github.io/halfsize/zh/video-size-calculator/) 算一下。

**20 MB 到底能装多长的视频？**
1.2 Mbps 的 720p 大约两分钟。五分钟只有 400 kbps（低运动 540p）才成立，十分钟只剩 133 kbps，
那是幻灯片不是视频。0.1.9 起工具会在编码前先算这笔账，直接告诉你这段时长最小能压到多少，
一秒出结果，不用等十分钟。

**iPhone 拍的视频压完为什么发灰？**
因为它是 HDR。iPhone 12 以后默认录 HLG，旧工具会把这些像素当成普通 8-bit 视频重编码，
却仍然打着 HDR 的标签，播放器就按平的方式显示。`halfsize` 会识别 HLG 和 PQ，在同一次编码里
转成 SDR BT.709，连画质检测的参照也一起转，所以输出和你在手机上看到的一致。
低于 0.1.9 的版本请直接升级，调码率是没用的。

**为什么给我降分辨率了？**
因为 20 MB 的 4K 根本不够比特，硬撑 4K 只会满屏马赛克。降分辨率、把每像素比特数保住，
通常比「分辨率不变但饿死编码器」好看得多。不想降就加 `--no-downscale`。

**为什么输出比目标小一点，而不是刚好等于？**
容器开销和两遍 ABR 都会有波动。`halfsize` 会刻意瞄准低 3%，保证不会超过平台的硬上限。
上面那个例子里，最终比目标低 0.4%。

**H.264 还是 H.265？**
H.264 到处都能播，包括老安卓机和浏览器。H.265 同画质大约小 30%，但部分剪辑软件和老硬件
支持得别扭。默认 H.264。

**Windows / macOS / Linux 都能用吗？**
能。就是 Node.js + FFmpeg，没有平台特定的东西。

**能批量压一个文件夹吗？**
能。直接把文件列出来，或者让 shell 展开：

```bash
npx halfsize *.mp4 --to 25mb
```

每个文件单独出方案和结论，某个失败不影响后面的，`--json` 返回 `{ "files": [ ... ] }`。
多个输入时不能用 `--out`。

**能把视频直接拖到 exe 上吗？**
Windows 上可以。拖到 `halfsize.exe` 上，它会按 CRF 23 压，然后停住窗口让你看到结果。
想指定大小，可以在快捷方式里加 `--to 20mb`。

**Windows 上不装 Node.js 能用吗？**
能。从[最新 release](https://github.com/YKLovePython/halfsize/releases/latest) 下载
`halfsize-0.3.0-win-x64-full.zip`（已带 FFmpeg），解压后把视频拖到 `halfsize.exe` 上，或者在
那个目录运行 `halfsize.exe 视频.mp4 --to 20mb`。更小的 `halfsize-0.3.0-win-x64.zip` 会在首次
使用 `halfsize --fix` 时下载 FFmpeg。

**能加进右键菜单吗？**
运行一次 `halfsize --install-menu`。它会给 MP4、MOV、MKV、AVI、WebM、M4V、WMV 加当前用户
（`HKCU`）的右键项，包含 20、16、10 MB 和 CRF 23 四个选择，不需要管理员权限。
`halfsize --uninstall-menu` 可以删掉。Windows 11 会把它放在「显示更多选项」里。

**能在 CI 里因为画质下降而失败吗？**
可以。`--min-vmaf 93` 会在测完后检查 VMAF，低于 93 就以退出码 `2` 结束。FFmpeg 没有
`libvmaf` 时同样判为失败，而不是没有证据地放行。

**为什么叫 halfsize？**
因为「能小多少」的答案通常是「差不多一半，或者远不止一半」。它每次都会把真实数字告诉你。

## 路线图

- 硬件编码（NVENC / QSV / VideoToolbox）作为可选的快速路径
- 文件夹监听，新文件一出现就自动压
- 字幕和多音轨原样保留
- 源已经是 AV1 时改用 AV1（`libsvtav1`）

想要哪个就开 issue，或者到 [GitHub Discussions](https://github.com/YKLovePython/halfsize/discussions)
聊一声。欢迎 PR，见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 开发

```bash
git clone https://github.com/YKLovePython/halfsize.git
cd halfsize
npm install
npm test
npm run benchmark
node bin/halfsize.mjs --web
```

测试里包含一次真实的端到端编码：用 FFmpeg 生成素材、压到目标大小、探测输出、断言大小和 SSIM。
仓库里不放视频素材。

## 许可证

MIT。

版本变化见 [CHANGELOG.md](CHANGELOG.md)。

---

如果 `halfsize` 帮你少猜了一次码率，点个 star 能让下一个人也找到它。
