#!/usr/bin/env bash
# ============================================================
# BOMLift 宣传视频静帧渲染脚本
# 把 scripts/video/frames.html 用无头 Chrome 渲染成 PNG 静帧
#   docs/video/frames/*.png       1920x1080 横屏
#   docs/video/frames-tall/*.png  1080x1920 竖屏（抖音）
# 依赖：Google Chrome / Chromium / Edge（任选）
# 用法：bash scripts/make-frames.sh            # 渲染横屏 + 竖屏全部场景
#       bash scripts/make-frames.sh wide       # 仅横屏
#       bash scripts/make-frames.sh tall 03    # 仅竖屏第 03 个场景
#       CHROME=/path/to/chrome bash scripts/make-frames.sh
# 渲染完成后执行：bash scripts/make-video.sh
# ============================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

LAYOUT="${1:-both}"
ONLY="${2:-}"

find_chrome() {
  local candidates=(
    "${CHROME:-}"
    "C:/Program Files/Google/Chrome/Application/chrome.exe"
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe"
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    "$(command -v google-chrome || true)"
    "$(command -v chromium || true)"
    "$(command -v chromium-browser || true)"
  )
  for c in "${candidates[@]}"; do
    [ -n "$c" ] && [ -x "$c" ] && { echo "$c"; return 0; }
  done
  return 1
}

CHROME_BIN="$(find_chrome)" || { echo "错误：未找到 Chrome/Chromium/Edge，可用 CHROME=/path/to/chrome 指定"; exit 1; }

ROOT_WIN="$(pwd -W 2>/dev/null || pwd)"
PROFILE="$(mktemp -d 2>/dev/null || echo "/tmp/bomlift-chrome-profile")"
URL_BASE="file:///${ROOT_WIN//\\//}/scripts/video/frames.html"

names=(
  "01:01-title" "02:02-pain" "03:03-drop-and-stitch" "04:04-checks" "05:05-edit-export"
  "06:06-scanned" "07:07-local-engine" "08:08-audience" "09:09-pricing-deploy" "10:10-outro"
)

render() {
  local layout="$1" w h outdir q
  if [ "$layout" = "tall" ]; then w=1080; h=1920; outdir="docs/video/frames-tall"; q="&layout=tall"
  else w=1920; h=1080; outdir="docs/video/frames"; q=""; fi
  mkdir -p "$outdir"
  local entry s name
  for entry in "${names[@]}"; do
    s="${entry%%:*}"; name="${entry#*:}"
    if [ -n "$ONLY" ] && [ "$s" != "$ONLY" ]; then continue; fi
    "$CHROME_BIN" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
      --user-data-dir="$PROFILE" --window-size="${w},${h}" --virtual-time-budget=4000 \
      --screenshot="${ROOT_WIN}\\${outdir//\//\\}\\${name}.png" \
      "${URL_BASE}?s=${s}${q}" >/dev/null 2>&1 || true
    echo "  rendered ${outdir}/${name}.png"
  done
}

echo "Chrome：$CHROME_BIN"
[ "$LAYOUT" = "wide" ] || render tall
[ "$LAYOUT" = "tall" ] || render wide
echo "完成。接着执行：bash scripts/make-video.sh"
