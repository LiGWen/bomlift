#!/usr/bin/env bash
# ============================================================
# BOMLift 宣传视频配音生成脚本（edge-tts，微软神经网络语音）
# 输出：docs/video/audio/<场景名>.mp3
#
# 依赖：pip install edge-tts（需要联网）
# 用法：
#   bash scripts/make-voice.sh
#   VOICE=zh-CN-YunyangNeural RATE=+12% bash scripts/make-voice.sh   # 更换音色 / 语速
# 可用中文音色：zh-CN-YunxiNeural（云希·男·自然）、zh-CN-YunyangNeural（云扬·男·沉稳）、
#               zh-CN-XiaoxiaoNeural（晓晓·女·亲和）、zh-CN-XiaoyiNeural（晓伊·女·活泼）
# 生成后执行 bash scripts/make-video.sh 合成成片
# ============================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

VOICE="${VOICE:-zh-CN-YunxiNeural}"
RATE="${RATE:-+10%}"
PITCH="${PITCH:-+0Hz}"
AUDIO_DIR="docs/video/audio"

python -c "import edge_tts" >/dev/null 2>&1 || { echo "错误：未安装 edge-tts，请先执行 pip install edge-tts"; exit 1; }

mkdir -p "$AUDIO_DIR"

# 场景名|旁白文案（与 docs/video/storyboard.md 的旁白台本一一对应）
NARRATION=(
  "01-title|BOMLift，把供应商发来的 PDF 报价单，秒变成一张干净的 BOM 表。"
  "02-pain|没有表格线、跨页重复表头、欧元小数点写成逗号——靠复制粘贴，两小时还未必对得上。"
  "03-drop-and-stitch|把 PDF 拖进来。两页物料清单，自动拼成一张表，表头、列角色全部识别，置信度百分之百。"
  "04-checks|每一行自动核对：数量乘单价，等不等于小计；每页印刷合计，对不对得上账。算错的那一行，直接标出来。"
  "05-edit-export|表格里逐格改，改完导出 CSV、Excel 或 JSON，直接进 ERP。"
  "06-scanned|扫描件也不装懂：直接告诉你没有文字层，需要先做 OCR，绝不编造空表。"
  "07-local-engine|解析全部发生在本地，PDF 不上传、不留存；可选大模型兜底，默认完全离线。"
  "08-audience|硬件采购、S Q E、小工厂、外贸跟单，三分钟就能上手。"
  "09-pricing-deploy|开源 M I T，Docker 一键部署，手机也能装成应用；每月免费十页，重度使用十九美元一个月。"
  "10-outro|现在，挑一份很乱的报价单丢进去试试。合作与定制，请联系屏幕下方的邮箱。"
)

echo "音色：$VOICE  语速：$RATE  音调：$PITCH"
for entry in "${NARRATION[@]}"; do
  name="${entry%%|*}"
  text="${entry#*|}"
  out="$AUDIO_DIR/$name.mp3"
  python -m edge_tts --voice "$VOICE" --rate="$RATE" --pitch="$PITCH" --text "$text" --write-media "$out" >/dev/null 2>&1
  dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$out")
  printf "  %-22s %6.2fs  %s\n" "$name" "$dur" "$text"
done

echo ""
echo "配音已生成到 $AUDIO_DIR/，接着执行：bash scripts/make-video.sh"
