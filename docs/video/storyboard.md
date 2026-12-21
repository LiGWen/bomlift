# BOMLift 宣传视频 · 分镜脚本与旁白台本

> 成片：
> - **横屏版** [`bomlift-promo.mp4`](bomlift-promo.mp4) — 1920×1080 · 30fps · H.264 + AAC · 83.3 秒 · 中文配音
> - **竖屏版（抖音）** [`bomlift-promo-vertical.mp4`](bomlift-promo-vertical.mp4) — 1080×1920 · 30fps · H.264 + AAC · 83.3 秒 · 中文配音
> - 封面：[`poster.jpg`](poster.jpg)（横屏）/ [`poster-vertical.jpg`](poster-vertical.jpg)（竖屏）
> - 抖音发布文案：[`../marketing/douyin.md`](../marketing/douyin.md)

---

## 1. 成片定位

| 项目 | 说明 |
| --- | --- |
| 核心信息 | 供应商 PDF 报价单 → 干净可编辑的 BOM 表；自动验算，导出 CSV / XLSX / JSON |
| 目标观众 | 硬件采购、SQE、小工厂跟单、外贸业务、独立开发者 |
| 叙事结构 | 痛点（旧方式）→ 演示（拖入即得）→ 信任（验算 / 诚实边界 / 本地解析）→ 适用人群 → 价格与部署 → 行动号召 |
| 视觉语言 | 沿用产品的「暖纸色工程稿」设计：纸色网格底 `#f2efe6`、墨色 `#0d1b24`、信号绿 `#c9f24d`、硬阴影卡片、等宽小标 |
| 配音 | 微软神经网络语音 `zh-CN-YunxiNeural`（云希 · 男声），语速 +10%，响度 −16 LUFS |
| 素材来源 | 全部来自真实运行截图 `assets/screens/*.png`（2160×1350）+ HTML/CSS 排版静帧 |

---

## 2. 分镜时间轴

| # | 场景 | 开始 (s) | 时长 (s) | 画面要点 | 旁白 |
| --- | --- | ---: | ---: | --- | --- |
| 01 | 品牌开场 | 0.00 | 7.30 | 大字 `PDFs in. / Clean BOM out.`、中文副标、四行 BOM 小卡与 `✓ QTY × PRICE OK` 标签 | BOMLift，把供应商发来的 PDF 报价单，秒变成一张干净的 BOM 表。 |
| 02 | 痛点 | 6.80 | 9.46 | 深色底；三张问题卡：列错位 / 算错没人发现 / 换一家就重来，代码片 `DO-214AA6`、`4 × 0.41 = 1.64`、`1,80` | 没有表格线、跨页重复表头、欧元小数点写成逗号——靠复制粘贴，两小时还未必对得上。 |
| 03 | 拖入即得 | 15.76 | 10.18 | 左文右图：`app?sample=nx-240-connector-bom.pdf` 真实界面，13 行物料、置信度 100% | 把 PDF 拖进来。两页物料清单，自动拼成一张表，表头、列角色全部识别，置信度百分之百。 |
| 04 | 自动验算 | 25.44 | 10.80 | 左文右图：`app?sample=fx-7-relay-quote.pdf`，标红行 + 标注条 `! 4 × 0.41 = 1.64 ≠ 1.80`、`Page 1 total 19.04 ✓` | 每一行自动核对：数量乘单价，等不等于小计；每页印刷合计，对不对得上账。算错的那一行，直接标出来。 |
| 05 | 逐格编辑 + 导出 | 35.74 | 8.23 | 三张导出卡：CSV（UTF-8 带 BOM）/ XLSX（真数字 · 冻结表头 · Summary 页）/ JSON（无损） | 表格里逐格改，改完导出 CSV、Excel 或 JSON，直接进 ERP。 |
| 06 | 扫描件不装懂 | 43.47 | 8.11 | 左文右图：`app?sample=hx-12-scanned.pdf` 的告警界面，`status: scanned` | 扫描件也不装懂：直接告诉你没有文字层，需要先做 OCR，绝不编造空表。 |
| 07 | 本地解析引擎 | 51.08 | 8.69 | 深色底；五步流程框：PDF 字节 → 坐标聚类 → 列模型 → 角色与校验 → BomDocument；四枚能力胶囊 | 解析全部发生在本地，PDF 不上传、不留存；可选大模型兜底，默认完全离线。 |
| 08 | 适用人群 | 59.27 | 7.11 | 四张角色卡：硬件采购·寻源 / 小工厂·跟单 / 外贸业务·代理商 / SQE·器件工程师 | 硬件采购、SQE、小工厂、外贸跟单，三分钟就能上手。 |
| 09 | 价格与部署 | 65.88 | 9.24 | FREE $0（每月 10 页）与 PRO $19/月（500 页）两张价卡；Docker 一键部署、PWA 装进手机 | 开源 MIT，Docker 一键部署，手机也能装成应用；每月免费十页，重度使用十九美元一个月。 |
| 10 | 行动号召 | 74.62 | 8.69 | 深色底；Logo、`GitHub · LiGWen/bomlift`、`npm install && npm run dev`、`leen_wh@163.com` | 现在，挑一份很乱的报价单丢进去试试。合作与定制，请联系屏幕下方的邮箱。 |

> 场景时长按「旁白时长 + 1.25 秒留白」自动计算；旁白在场景开始后 0.45 秒进入，场景之间 0.5 秒叠化转场，片头 0.5 秒淡入、片尾 1 秒淡出。总时长 83.3 秒。

---

## 3. 旁白台本

| 场景 | 文案 | 音频 |
| --- | --- | --- |
| 01-title | BOMLift，把供应商发来的 PDF 报价单，秒变成一张干净的 BOM 表。 | `audio/01-title.mp3` |
| 02-pain | 没有表格线、跨页重复表头、欧元小数点写成逗号——靠复制粘贴，两小时还未必对得上。 | `audio/02-pain.mp3` |
| 03-drop-and-stitch | 把 PDF 拖进来。两页物料清单，自动拼成一张表，表头、列角色全部识别，置信度百分之百。 | `audio/03-drop-and-stitch.mp3` |
| 04-checks | 每一行自动核对：数量乘单价，等不等于小计；每页印刷合计，对不对得上账。算错的那一行，直接标出来。 | `audio/04-checks.mp3` |
| 05-edit-export | 表格里逐格改，改完导出 CSV、Excel 或 JSON，直接进 ERP。 | `audio/05-edit-export.mp3` |
| 06-scanned | 扫描件也不装懂：直接告诉你没有文字层，需要先做 OCR，绝不编造空表。 | `audio/06-scanned.mp3` |
| 07-local-engine | 解析全部发生在本地，PDF 不上传、不留存；可选大模型兜底，默认完全离线。 | `audio/07-local-engine.mp3` |
| 08-audience | 硬件采购、S Q E、小工厂、外贸跟单，三分钟就能上手。 | `audio/08-audience.mp3` |
| 09-pricing-deploy | 开源 M I T，Docker 一键部署，手机也能装成应用；每月免费十页，重度使用十九美元一个月。 | `audio/09-pricing-deploy.mp3` |
| 10-outro | 现在，挑一份很乱的报价单丢进去试试。合作与定制，请联系屏幕下方的邮箱。 | `audio/10-outro.mp3` |

> 文案里的英文缩写（S Q E、M I T）用空格隔开，避免语音合成把它读成一个单词；「一百」「十九」写成中文数字保证读法自然。

---

## 4. 文件结构

```
docs/video/
├── bomlift-promo.mp4            横屏成片（1920×1080）
├── bomlift-promo-vertical.mp4   竖屏成片（1080×1920，抖音）
├── poster.jpg / poster-vertical.jpg
├── storyboard.md                本文件
├── frames/                      横屏静帧 10 张（1920×1080 PNG，由 HTML 渲染）
├── frames-tall/                 竖屏静帧 10 张（1080×1920 PNG）
└── audio/                       旁白 10 段（MP3，edge-tts 生成）

scripts/
├── video/frames.html            静帧的 HTML/CSS 源稿（10 个场景，支持 wide / tall 两套布局）
├── make-frames.sh               无头 Chrome 渲染静帧
├── make-voice.sh                edge-tts 生成旁白
└── make-video.sh                ffmpeg 合成成片（横屏 + 竖屏）
```

---

## 5. 如何重制

### 5.1 修改文案后重新配音

```bash
# 1) 编辑 scripts/make-voice.sh 里的 NARRATION 数组
# 2) 重新生成全部旁白（可选音色：YunyangNeural 沉稳 / XiaoxiaoNeural 亲和 / XiaoyiNeural 活泼）
bash scripts/make-voice.sh
# 或换音色 / 语速
VOICE=zh-CN-YunyangNeural RATE=+12% bash scripts/make-voice.sh

# 3) 重新合成（先横屏、再竖屏；总时长会随旁白自动调整）
bash scripts/make-video.sh
```

### 5.2 修改画面后重新渲染静帧

```bash
# 编辑 scripts/video/frames.html 后：
bash scripts/make-frames.sh            # 横屏 + 竖屏全部 10 个场景
bash scripts/make-frames.sh wide 03    # 只重渲染横屏第 03 个场景
CHROME=/path/to/chrome bash scripts/make-frames.sh   # 指定浏览器

# 再合成视频
bash scripts/make-video.sh
```

> 依赖：Chrome / Chromium / Edge（渲染静帧）、ffmpeg 5+（合成）、`pip install edge-tts`（配音，需联网）。没有 `audio/` 时 `make-video.sh` 自动输出静音字幕版。

### 5.3 加背景音乐

```bash
ffmpeg -y -i docs/video/bomlift-promo.mp4 -i bgm.mp3 \
  -filter_complex "[1:a]volume=0.12,aloop=loop=-1:size=2e9[b];[0:a][b]amix=inputs=2:duration=first:normalize=0[a]" \
  -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 160k -shortest docs/video/bomlift-promo-bgm.mp4
```

---

## 6. 设计规范（与产品一致）

| 元素 | 取值 |
| --- | --- |
| 纸色背景 | `#f2efe6` + 36px 网格线（`rgba(13,27,36,.035)`） |
| 深色场景 | `#0d1e2b` + 浅绿网格线 |
| 主文字 / 次文字 | `#0d1b24` / `#2f444e` · 深底上用 `#f2efe6` |
| 信号色 | `#c9f24d`（高亮块、标签、进度条）· 深色 `#a9d92c` |
| 告警色 | `#b4450f`（算错行标注） |
| 字体 | 中文：Noto Sans SC / Microsoft YaHei；英文与数字：Inter；等宽：Consolas / JetBrains Mono |
| 卡片语言 | 2–2.5px 墨色边框 + 硬阴影（偏移 5–12px）、直角、等宽大写小标 |
| 每帧固定元素 | 左上 Logo + BOMLift 字标；右上全大写等宽场景说明；左下 `github.com/LiGWen/bomlift`；右下进度条 + `0X / 10` |

> 截图里出现的 `localhost:3000/app?sample=...` 是浏览器地址条装饰，不代表需要在线访问。
