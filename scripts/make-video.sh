#!/usr/bin/env bash
# ============================================================
# BOMLift 宣传视频合成脚本（画面 + 中文配音）
# 输入：docs/video/frames/*.png          （1920x1080 横屏静帧）
#       docs/video/frames-tall/*.png     （1080x1920 竖屏静帧，抖音版）
#       docs/video/audio/*.mp3           （旁白配音，可选；由 scripts/make-voice.sh 生成）
# 输出：docs/video/bomlift-promo.mp4           （1920x1080 横屏版）
#       docs/video/bomlift-promo-vertical.mp4  （1080x1920 竖屏版）
# 依赖：ffmpeg 5+（zoompan / xfade / adelay / amix / loudnorm）
# 用法：bash scripts/make-video.sh            # 横屏 + 竖屏
#       bash scripts/make-video.sh wide       # 仅横屏
#       bash scripts/make-video.sh tall       # 仅竖屏
#       没有 audio 目录时自动退化为静音字幕版
# ============================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

AUDIO_DIR="docs/video/audio"
FPS=30
XF=0.5            # 场景转场（叠化）时长
VOICE_LEAD=0.45   # 旁白在场景开始后延迟多少秒进入
VOICE_TAIL=0.80   # 旁白结束后至少保留多少秒再切下一场景
MODE="${1:-both}"

# 场景与基础停留时长（秒）；若该场景有配音且放不下，会自动延长
SCENES=(
  "01-title:4.6"
  "02-pain:5.0"
  "03-drop-and-stitch:5.4"
  "04-checks:5.6"
  "05-edit-export:5.0"
  "06-scanned:5.0"
  "07-local-engine:5.2"
  "08-audience:4.8"
  "09-pricing-deploy:5.2"
  "10-outro:5.8"
)

command -v ffmpeg >/dev/null 2>&1 || { echo "错误：未找到 ffmpeg，请先安装并加入 PATH"; exit 1; }

build() {
  local layout="$1" frames_dir out in_w in_h out_w out_h
  if [ "$layout" = "tall" ]; then
    frames_dir="docs/video/frames-tall"; out="docs/video/bomlift-promo-vertical.mp4"
    in_w=$((1080 * 2)); in_h=$((1920 * 2)); out_w=1080; out_h=1920
  else
    frames_dir="docs/video/frames"; out="docs/video/bomlift-promo.mp4"
    in_w=$((1920 * 2)); in_h=$((1080 * 2)); out_w=1920; out_h=1080
  fi

  local n=${#SCENES[@]}
  local inputs=() fc="" durs=() starts=()
  local aud_names=() aud_files=()

  local start="0"
  for i in "${!SCENES[@]}"; do
    local entry="${SCENES[$i]}" name="${SCENES[$i]%%:*}" base="${SCENES[$i]##*:}"
    local f="$frames_dir/$name.png"
    [ -f "$f" ] || { echo "错误：缺少静帧 $f"; exit 1; }

    local dur="$base"
    local audio="$AUDIO_DIR/$name.mp3"
    if [ -f "$audio" ] && [ -s "$audio" ]; then
      local ad
      ad=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$audio")
      dur=$(awk -v b="$base" -v a="$ad" -v lead="$VOICE_LEAD" -v tail="$VOICE_TAIL" \
        'BEGIN { d = b; need = a + lead + tail; if (need > d) d = need; printf "%.2f", d }')
      aud_files+=("$audio")
      aud_names+=("$name")
    fi

    inputs+=(-i "$f")
    starts+=("$start")
    durs+=("$dur")

    local frames
    frames=$(awk -v d="$dur" -v fps="$FPS" 'BEGIN { printf "%d", d * fps }')
    fc+="[$i:v]scale=${in_w}:${in_h}:flags=lanczos,zoompan=z='min(zoom+0.00035,1.06)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${out_w}x${out_h}:fps=${FPS},setsar=1,format=yuv420p[v$i];"

    start=$(awk -v s="$start" -v d="$dur" -v x="$XF" 'BEGIN { printf "%.3f", s + d - x }')
  done

  # 场景之间 xfade 叠化
  local offset="0"
  for ((i = 1; i < n; i++)); do
    local prev_dur="${durs[$((i - 1))]}"
    offset=$(awk -v o="$offset" -v d="$prev_dur" -v x="$XF" 'BEGIN { printf "%.3f", o + d - x }')
    if [ "$i" -eq 1 ]; then
      fc+="[v0][v1]xfade=transition=fade:duration=${XF}:offset=${offset}[x1];"
    else
      fc+="[x$((i - 1))][v${i}]xfade=transition=fade:duration=${XF}:offset=${offset}[x$i];"
    fi
  done

  local total fade_out
  total=$(awk -v o="$offset" -v d="${durs[$((n - 1))]}" 'BEGIN { printf "%.3f", o + d }')
  fade_out=$(awk -v t="$total" 'BEGIN { printf "%.3f", t - 1.0 }')
  fc+="[x$((n - 1))]fade=t=in:st=0:d=0.5,fade=t=out:st=${fade_out}:d=1.0,format=yuv420p[vout]"

  # 旁白轨
  local map_audio=() has_audio=0
  if [ "${#aud_files[@]}" -gt 0 ]; then
    has_audio=1
    fc+=";"
    local mix=""
    for k in "${!aud_files[@]}"; do
      local aname="${aud_names[$k]}" si=-1
      for i in "${!SCENES[@]}"; do
        if [ "${SCENES[$i]%%:*}" = "$aname" ]; then si=$i; break; fi
      done
      local in_idx=$((n + k))
      inputs+=(-i "${aud_files[$k]}")
      local ms
      ms=$(awk -v s="${starts[$si]}" -v lead="$VOICE_LEAD" 'BEGIN { printf "%d", (s + lead) * 1000 }')
      local out_label="a${k}"
      fc+="[$in_idx:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,adelay=delays=${ms}:all=1[$out_label];"
      mix+="[$out_label]"
    done
    if [ "${#aud_files[@]}" -eq 1 ]; then
      fc+="${mix}loudnorm=I=-16:TP=-1.5:LRA=11,alimiter=limit=0.97,apad[aout];"
    else
      fc+="${mix}amix=inputs=${#aud_files[@]}:duration=longest:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11,alimiter=limit=0.97,apad[aout];"
    fi
    fc="${fc%;}"
    map_audio=(-map "[aout]" -c:a aac -b:a 160k -ar 48000)
  fi

  echo "合成 [${layout}] ${n} 个场景，时长 ${total}s，配音 $([ "$has_audio" -eq 1 ] && echo "${#aud_files[@]} 段" || echo "无") ..."
  mkdir -p "$(dirname "$out")"
  ffmpeg -y -hide_banner -loglevel warning \
    "${inputs[@]}" \
    -filter_complex "$fc" \
    -map "[vout]" "${map_audio[@]}" -shortest \
    -c:v libx264 -preset medium -crf 23 -pix_fmt yuv420p \
    -movflags +faststart -r "$FPS" \
    "$out"

  echo "完成：$out"
  ffprobe -v error -show_entries format=duration,size -of default=noprint_wrappers=1 "$out"

  if [ "$layout" = "wide" ]; then
    echo ""
    echo "场景时间表（秒）："
    for i in "${!SCENES[@]}"; do
      name="${SCENES[$i]%%:*}"
      printf "  %-22s 开始 %7.2f   时长 %5.2f\n" "$name" "${starts[$i]}" "${durs[$i]}"
    done
  fi
}

echo "旁白音频：$(ls "$AUDIO_DIR"/*.mp3 2>/dev/null | wc -l) 段"
[ "$MODE" = "wide" ] || build tall
[ "$MODE" = "tall" ] || build wide
