"""Generate realistic sample spec-sheet PDFs for testing and the in-app demo.

These mimic the documents hardware buyers actually receive from suppliers:
  1. ruled BOM table with merged group header + repeated header across pages
  2. borderless (whitespace aligned) table with wrapped descriptions and total row
  3. a 2-page document with a cover paragraph, notes, and a table mid-page
"""
import os
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.pdfgen import canvas

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "samples")
os.makedirs(OUT, exist_ok=True)

FONT = "Helvetica"
MONO = "Courier"


def text(c, x, y, s, size=8, font=FONT, color=colors.HexColor("#111111")):
    c.setFont(font, size)
    c.setFillColor(color)
    c.drawString(x, y, s)


def header(c, title, sub, page, pages):
    w, h = A4
    c.setFillColor(colors.HexColor("#0f2a3d"))
    c.rect(0, h - 26 * mm, w, 26 * mm, fill=1, stroke=0)
    text(c, 18 * mm, h - 13 * mm, title, 15, FONT, colors.white)
    text(c, 18 * mm, h - 19 * mm, sub, 8, FONT, colors.HexColor("#b8ccd9"))
    text(c, w - 34 * mm, h - 13 * mm, "DOC-2026-0412", 8, MONO, colors.HexColor("#b8ccd9"))
    c.setFillColor(colors.HexColor("#7a8b96"))
    c.rect(0, 8 * mm, w, 0.3 * mm, fill=1, stroke=0)
    text(c, 18 * mm, 4.5 * mm, "Northbridge Components Ltd.  |  Confidential specification - for quotation only", 6.5, FONT, colors.HexColor("#7a8b96"))
    text(c, w - 28 * mm, 4.5 * mm, f"Page {page} / {pages}", 6.5, FONT, colors.HexColor("#7a8b96"))


# ----------------------------------------------------------------------------
# Sample 1: ruled, multi-page connector BOM with merged header + repeated header
# ----------------------------------------------------------------------------
COLS = [("Pos", 16), ("Part number", 44), ("Description", 66), ("Qty", 18), ("Unit (USD)", 26), ("Total (USD)", 26)]
ROWS_P1 = [
    ("1", "NB-CON-2401", "Board-to-board connector, 20 pin", "2", "1.8500", "3.70"),
    ("2", "NB-CON-2402", "Board-to-board connector, 40 pin", "1", "2.4200", "2.42"),
    ("3", "NB-CAP-1005", "MLCC 100nF 50V X7R 0402", "120", "0.0042", "0.50"),
    ("4", "NB-RES-4701", "Thick film resistor 4K7 1% 0603", "80", "0.0021", "0.17"),
    ("5", "NB-IC-8820", "MCU, ARM Cortex-M0+, 64KB flash, LQFP-48", "1", "3.1500", "3.15"),
    ("6", "NB-CRY-1600", "Crystal 16.000MHz 20pF SMD 3225", "1", "0.2100", "0.21"),
    ("7", "NB-LED-3300", "Green LED 525nm 0603, 120mcd", "4", "0.0180", "0.07"),
    ("8", "NB-IND-2200", "Power inductor 22uH 1.2A shielded 6045", "2", "0.3100", "0.62"),
]
ROWS_P2 = [
    ("9", "NB-REG-5000", "LDO regulator 3.3V 500mA SOT-23-5", "2", "0.0950", "0.19"),
    ("10", "NB-CON-9001", "USB Type-C receptacle, 16 pin, mid-mount", "1", "0.3400", "0.34"),
    ("11", "NB-SW-0012", "Tactile switch 6x6x5mm 160gf SMD", "3", "0.0450", "0.14"),
    ("12", "NB-PCB-4410", "PCB, 4 layer, ENIG, 1.6mm, 62x38mm", "1", "1.2000", "1.20"),
    ("13", "NB-SH-0020", "EMI shield can, 30x22x3.2mm, nickel silver", "1", "0.2800", "0.28"),
]


def sample1(path):
    w, h = A4
    x0 = 18 * mm
    y_top = h - 48 * mm
    row_h = 7 * mm
    total_w = sum(t[1] for t in COLS) * mm

    c = canvas.Canvas(path, pagesize=A4)
    for page, rows, total in ((1, ROWS_P1, "10.84"), (2, ROWS_P2, "2.15")):
        header(c, "NX-240 Board-to-Board Adapter", "Bill of Materials - Rev C - 12 Nov 2026", page, 2)
        y = y_top
        y = y_top
        if page == 1:
            text(c, x0, y, "1. Electrical specification summary", 10, FONT, colors.HexColor("#0f2a3d"))
            lines = [
                "Supply voltage 3.3 V +/- 5%, operating temperature -40 C to +85 C, RoHS3 compliant.",
                "All quantities are for one finished assembly. MoQ 500 pcs, lead time 18 working days.",
            ]
            yy = y - 6 * mm
            for ln in lines:
                text(c, x0, yy, ln, 8, FONT, colors.HexColor("#333333"))
                yy -= 4.2 * mm
            y = yy - 8 * mm
        else:
            text(c, x0, y, "2. Bill of materials (continued)", 10, FONT, colors.HexColor("#0f2a3d"))
            y -= 8 * mm

        # header row 1: merged group header
        c.setFillColor(colors.HexColor("#0f2a3d"))
        c.rect(x0, y - 6.5 * mm, total_w, 6.5 * mm, fill=1, stroke=0)
        text(c, x0 + 2 * mm, y - 4.6 * mm, "Item group: PCB assembly - NX-240", 7.5, FONT, colors.white)

        # header row 2: column headers
        y -= 6.5 * mm
        c.setFillColor(colors.HexColor("#dfe8ee"))
        c.rect(x0, y - 6.5 * mm, total_w, 6.5 * mm, fill=1, stroke=0)
        cx = x0
        for name, cw in COLS:
            cw = cw * mm
            c.setStrokeColor(colors.HexColor("#8da2b0"))
            c.setLineWidth(0.5)
            c.rect(cx, y - 6.5 * mm, cw, 6.5 * mm, fill=0, stroke=1)
            text(c, cx + 1.5 * mm, y - 4.7 * mm, name, 7.5, FONT, colors.HexColor("#0f2a3d"))
            cx += cw
        y -= 6.5 * mm

        # data rows
        for r in rows:
            cx = x0
            for val, (name, cw) in zip(r, COLS):
                cw = cw * mm
                c.setStrokeColor(colors.HexColor("#b6c4cc"))
                c.setLineWidth(0.4)
                c.rect(cx, y - row_h, cw, row_h, fill=0, stroke=1)
                bold = name in ("Part number",)
                text(c, cx + 1.5 * mm, y - 4.8 * mm, val, 7.5, MONO if bold else FONT,
                     colors.HexColor("#0b1f2c"))
                cx += cw
            y -= row_h

        # total row
        cx = x0
        for i, (name, cw) in enumerate(COLS):
            cw = cw * mm
            c.setFillColor(colors.HexColor("#f2f6f9"))
            c.rect(cx, y - row_h, cw, row_h, fill=1, stroke=0)
            c.setStrokeColor(colors.HexColor("#8da2b0"))
            c.rect(cx, y - row_h, cw, row_h, fill=0, stroke=1)
            if i == 2:
                text(c, cx + 1.5 * mm, y - 4.8 * mm, "Total (excl. tax)", 7.5, FONT, colors.HexColor("#0f2a3d"))
            if i == 5:
                text(c, cx + 1.5 * mm, y - 4.8 * mm, total, 7.5, MONO, colors.HexColor("#0f2a3d"))
            cx += cw
        y -= row_h

        if page == 2:
            text(c, x0, y - 10 * mm, "3. Notes", 10, FONT, colors.HexColor("#0f2a3d"))
            notes = [
                "- DO NOT substitute part numbers marked as critical without written approval.",
                "- Packaging: anti-static tray, 50 pcs per tray, 4 trays per carton.",
            ]
            for i, n in enumerate(notes):
                text(c, x0, y - 16 * mm - i * 4.2 * mm, n, 7.5, FONT, colors.HexColor("#333333"))
        c.showPage()
    c.save()


# ----------------------------------------------------------------------------
# Sample 2: borderless table, wrapped description column, footer total
# ----------------------------------------------------------------------------
def sample2(path):
    w, h = A4
    c = canvas.Canvas(path, pagesize=A4)
    header(c, "PV-9 Solar Micro-Inverter", "RFQ - component list - 03 Dec 2026", 1, 1)
    text(c, 18 * mm, h - 48 * mm, "Requested parts - quotation form", 10, FONT, colors.HexColor("#0f2a3d"))

    xs = [18 * mm, 34 * mm, 78 * mm, 132 * mm, 145 * mm, 158 * mm, 178 * mm]
    heads = ["#", "Mfr part no.", "Description", "Package", "Qty", "Unit USD", "Ext. USD"]
    y = h - 60 * mm
    for x, hd in zip(xs, heads):
        text(c, x, y, hd, 7.5, FONT, colors.HexColor("#51636f"))

    rows = [
        ("1", "ST-LM5164", "Sync buck converter, 3-40V, 3A,", "MSOP-10", "2", "1.2400", "2.48"),
        ("", "", "low Iq, always-on rails", "", "", "", ""),
        ("2", "TI-BQ25798", "Switch-mode charger, 1-4 cell, 5A,", "QFN-24", "1", "2.9100", "2.91"),
        ("", "", "I2C, NVDC power path", "", "", "", ""),
        ("3", "MURATA-X7R", "MLCC 10uF 50V X7R 1206", "1206", "14", "0.0310", "0.43"),
        ("4", "VISHAY-SS", "Schottky diode 100V 5A, low Vf", "DO-214AA", "6", "0.0870", "0.52"),
        ("", "", "AEC-Q101 qualified", "", "", "", ""),
        ("5", "TI-ISO7741", "Quad digital isolator, 100Mbps,", "SOIC-16", "1", "1.1800", "1.18"),
        ("6", "EPCOS-T43", "Common mode choke 10mH, 2.5A", "THT", "1", "0.5600", "0.56"),
        ("7", "SUNON-K922", "AC axial fan 92mm, 230V, 22dBA", "Axial", "1", "4.1500", "4.15"),
        ("8", "NORGREN-T8", "IP67 cable gland, M16, nylon", "M16", "4", "0.4200", "1.68"),
    ]
    for r in rows:
        y -= 6.6 * mm
        for i, (val, x) in enumerate(zip(r, xs)):
            if not val:
                continue
            fnt = MONO if i == 1 else FONT
            col = colors.HexColor("#0b1f2c") if i != 2 else colors.HexColor("#333333")
            text(c, x, y, val, 7.5, fnt, col)
    y -= 4 * mm
    c.setStrokeColor(colors.HexColor("#8da2b0"))
    c.setLineWidth(0.6)
    c.line(xs[0], y + 2 * mm, 190 * mm, y + 2 * mm)
    y -= 4 * mm
    text(c, xs[4], y, "Total", 8, FONT, colors.HexColor("#0f2a3d"))
    text(c, xs[6], y, "13.91", 8, MONO, colors.HexColor("#0f2a3d"))

    text(c, xs[0], y - 14 * mm, "Prices valid for 30 days. Currency USD. Incoterms EXW Shenzhen.", 7, FONT, colors.HexColor("#51636f"))
    c.showPage()
    c.save()


# ----------------------------------------------------------------------------
# Sample 3: single page, 3-column short BOM (thin table) for quick demo
# ----------------------------------------------------------------------------
def sample3(path):
    w, h = A4
    c = canvas.Canvas(path, pagesize=A4)
    header(c, "BR-3 Enclosure Hardware Kit", "Packing list - 20 Nov 2026", 1, 1)
    x0, y = 18 * mm, h - 52 * mm
    text(c, x0, y, "Hardware kit contents", 11, FONT, colors.HexColor("#0f2a3d"))
    y -= 9 * mm
    cols = [("SKU", 40), ("Item / description", 86), ("Qty", 20), ("Weight (g)", 26)]
    rows = [
        ("CR-SCR-300", "M3x8 pan head screw, stainless A2", "12", "1.2"),
        ("CR-SCR-505", "M5x16 socket head cap screw, zinc plated", "4", "3.1"),
        ("CR-NUT-003", "M3 nyloc nut, stainless A2", "12", "0.4"),
        ("CR-STD-611", "Nylon spacer 6mm ID x 12mm, 10mm long", "4", "0.9"),
        ("CR-FEET-02", "Rubber foot, self adhesive, 18mm dia", "4", "1.6"),
        ("CR-WR-001", "Cable tie 100mm, black, pack of 100", "1", "38.0"),
        ("CR-DOC-01", "Quick start card, multilingual, printed", "1", "4.5"),
    ]
    cx = x0
    for name, cw in cols:
        cw = cw * mm
        c.setFillColor(colors.HexColor("#0f2a3d"))
        c.rect(cx, y - 6 * mm, cw, 6 * mm, fill=1, stroke=0)
        text(c, cx + 1.5 * mm, y - 4.3 * mm, name, 7.5, FONT, colors.white)
        cx += cw
    y -= 6 * mm
    for r in rows:
        cx = x0
        for val, (name, cw) in zip(r, cols):
            cw = cw * mm
            c.setStrokeColor(colors.HexColor("#b6c4cc"))
            c.setLineWidth(0.4)
            c.rect(cx, y - 6.5 * mm, cw, 6.5 * mm, fill=0, stroke=1)
            text(c, cx + 1.5 * mm, y - 4.5 * mm, val, 7.5, MONO if name == "SKU" else FONT, colors.HexColor("#0b1f2c"))
            cx += cw
        y -= 6.5 * mm
    c.showPage()
    c.save()


sample1(os.path.join(OUT, "nx-240-connector-bom.pdf"))
sample2(os.path.join(OUT, "pv-9-inverter-rfq.pdf"))
sample3(os.path.join(OUT, "br-3-hardware-kit.pdf"))
print("samples written to", OUT)


# ----------------------------------------------------------------------------
# Test fixtures (not shipped in the app): right-aligned EUR quote, scanned page,
# and a prose-only document with no table at all.
# ----------------------------------------------------------------------------
FIX = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "tests", "fixtures")
os.makedirs(FIX, exist_ok=True)


def sample4(path):
    """Right-aligned numeric columns, decimal commas, one bad line total, dup + missing MPN."""
    w, h = A4
    c = canvas.Canvas(path, pagesize=A4)
    header(c, "FX-7 Relay Driver Board", "Supplier quotation - currency EUR - 28 Nov 2026", 1, 1)
    y = h - 52 * mm
    text(c, 18 * mm, y, "Quotation lines", 10, FONT, colors.HexColor("#0f2a3d"))
    y -= 10 * mm

    right = {"qty": 122 * mm, "unit": 150 * mm, "total": 184 * mm}
    left = {"no": 18 * mm, "mpn": 30 * mm, "desc": 68 * mm}
    heads = [("no", "No", 0), ("mpn", "MPN", 0), ("desc", "Description", 0),
             ("qty", "Qty", 1), ("unit", "Unit (EUR)", 1), ("total", "Line total", 1)]
    c.setFillColor(colors.HexColor("#eef3f6"))
    c.rect(18 * mm, y - 5 * mm, 170 * mm, 7 * mm, fill=1, stroke=0)
    for key, label, is_right in heads:
        if is_right:
            c.setFont(FONT, 7.5); c.setFillColor(colors.HexColor("#0f2a3d"))
            c.drawRightString(right[key], y - 2.5 * mm, label)
        else:
            text(c, left[key], y - 2.5 * mm, label, 7.5, FONT, colors.HexColor("#0f2a3d"))
    y -= 7 * mm

    rows = [
        ("1", "OMR-RELAY-12", "SPDT relay 12V 10A PCB mount", "10", "0,85", "8,50"),
        ("2", "OMR-RELAY-24", "SPDT relay 24V 10A PCB mount", "6", "0,92", "5,52"),
        ("3", "TI-ULN2803", "Darlington array 8 channel 50V", "4", "0,41", "1,80"),
        ("4", "TI-ULN2803", "Darlington array 8 channel 50V", "2", "0,41", "0,82"),
        ("5", "", "Terminal block 2 way 5mm pitch", "20", "0,12", "2,40"),
    ]
    for r in rows:
        y -= 7 * mm
        c.setStrokeColor(colors.HexColor("#d5dee4"))
        c.setLineWidth(0.4)
        c.line(18 * mm, y - 2 * mm, 188 * mm, y - 2 * mm)
        text(c, left["no"], y, r[0], 7.5, FONT, colors.HexColor("#233"));
        text(c, left["mpn"], y, r[1], 7.5, MONO, colors.HexColor("#0b1f2c"))
        text(c, left["desc"], y, r[2], 7.5, FONT, colors.HexColor("#233"))
        for key, val in (("qty", r[3]), ("unit", r[4]), ("total", r[5])):
            c.setFont(MONO, 7.5); c.setFillColor(colors.HexColor("#0b1f2c"))
            c.drawRightString(right[key], y, val)
    y -= 10 * mm
    c.setFont(FONT, 8); c.setFillColor(colors.HexColor("#0f2a3d"))
    c.drawRightString(left["desc"] + 24 * mm, y, "Total EUR")
    c.setFont(MONO, 8)
    c.drawRightString(right["total"], y, "19,04")
    c.showPage()
    c.save()


def sample5(path):
    """Image-only page: simulates a scan with no text layer."""
    from PIL import Image, ImageDraw
    w, h = A4
    img = Image.new("RGB", (840, 1188), "#ffffff")
    d = ImageDraw.Draw(img)
    d.rectangle([60, 60, 780, 130], fill="#0f2a3d")
    d.text((80, 85), "SCANNED QUOTATION - HX-12 SENSOR MODULE", fill="#ffffff")
    for i in range(10):
        yy = 190 + i * 60
        d.line([60, yy + 34, 780, yy + 34], fill="#8da2b0", width=2)
        d.text((70, yy), f"{i+1:02d}   PART-{1000+i}   Sensor module assembly   {i+2}   EUR 4,{i+3}0", fill="#111111")
    img.save(os.path.join(FIX, "_scan_page.png"))
    c = canvas.Canvas(path, pagesize=A4)
    c.drawImage(os.path.join(FIX, "_scan_page.png"), 0, 0, width=w, height=h)
    c.showPage()
    c.save()
    os.remove(os.path.join(FIX, "_scan_page.png"))


def sample6(path):
    """Prose only: no table structure anywhere."""
    w, h = A4
    c = canvas.Canvas(path, pagesize=A4)
    header(c, "Quality Policy Statement", "Doc QP-01 Rev 4", 1, 1)
    para = [
        "Northbridge Components Ltd. is committed to supplying electronic assemblies that",
        "consistently meet customer requirements and applicable statutory regulations.",
        "Our quality management system is audited annually against ISO 9001:2015 and every",
        "production batch is traceable to its incoming material lots. Deviations are logged,",
        "reviewed in the weekly quality meeting and closed within ten working days.",
        "Suppliers are evaluated on delivery performance, defect rate and responsiveness.",
    ]
    y = h - 56 * mm
    for ln in para:
        text(c, 20 * mm, y, ln, 9.5, FONT, colors.HexColor("#222222"))
        y -= 6.2 * mm
    c.showPage()
    c.save()


sample4(os.path.join(FIX, "fx-7-relay-quote.pdf"))
sample5(os.path.join(FIX, "hx-12-scanned.pdf"))
sample6(os.path.join(FIX, "quality-policy-prose.pdf"))
print("fixtures written to", FIX)

# Two fixtures double as demo files in the app ("EUR, right-aligned" and "scanned").
import shutil
shutil.copy(os.path.join(FIX, "fx-7-relay-quote.pdf"), os.path.join(OUT, "fx-7-relay-quote.pdf"))
shutil.copy(os.path.join(FIX, "hx-12-scanned.pdf"), os.path.join(OUT, "hx-12-scanned.pdf"))
print("demo copies synced into public/samples")
