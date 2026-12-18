#!/usr/bin/env python3
"""Build the CRASHRIGHT AI 10-slide deck and matching PDF.

Temporary build dependencies (not application runtime dependencies):
  python -m pip install python-pptx reportlab pillow qrcode pymupdf pypdf

PDF method: ReportLab, because LibreOffice/soffice is unavailable in the build
sandbox. Both renderers consume the same coordinates, text wrapping and assets.
"""
from __future__ import annotations

import json
import math
import os
from pathlib import Path
from typing import Iterable

import qrcode
import pymupdf
from PIL import Image, ImageOps
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Inches, Pt
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas as pdfcanvas

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "docs" / "pitch-assets"
CAPTURES = ASSETS / "captures"
DERIVED = ASSETS / "derived"
DERIVED.mkdir(parents=True, exist_ok=True)
PPTX_OUT = ROOT / "CRASHRIGHT_AI_Pitch_Deck.pptx"
PDF_OUT = ROOT / "CRASHRIGHT_AI_Pitch_Deck.pdf"

W, H = 13.333333, 7.5
PW, PH = W * 72, H * 72
FONT = "DejaVu Sans"
FONT_REGULAR = "DejaVuSans"
FONT_BOLD = "DejaVuSans-Bold"
FONT_MONO = "DejaVuSansMono"
pdfmetrics.registerFont(TTFont(FONT_REGULAR, "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"))
pdfmetrics.registerFont(TTFont(FONT_BOLD, "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"))
pdfmetrics.registerFont(TTFont(FONT_MONO, "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"))

C = {
    "bg": "#05070D",
    "panel": "#0B1220",
    "panel2": "#0E1828",
    "grid": "#111D2C",
    "line": "#21344A",
    "white": "#F3F7FB",
    "text": "#D5E1EC",
    "muted": "#8FA5B8",
    "dim": "#5F7488",
    "cyan": "#00E5FF",
    "emerald": "#00FF9D",
    "amber": "#FFB300",
    "crimson": "#FF4D5E",
}
BANNER = "Decision support. Not a diagnosis. ER team to assess on arrival."
LIVE = "https://crashright-ai.vercel.app"
REPO = "https://github.com/priyanshu098-tech/CRASHRIGHT-AI"
COCKPIT = LIVE + "/dispatcher"
STALE = LIVE + "/dispatcher?demo=staleFlip"
SIM = LIVE + "/simulation?demo=run"
AUDIT = LIVE + "/audit?demo=show"
EVIDENCE = LIVE + "/evidence"
TIMING = "TOTAL DECK TALK TRACK: 20s problem (slides 1–2) + 70s solution/live flow (slides 3–8) + 30s impact/next (slides 9–10) = 120 seconds."


def rgb(value: str) -> RGBColor:
    value = value.lstrip("#")
    return RGBColor(int(value[0:2], 16), int(value[2:4], 16), int(value[4:6], 16))


def rl_color(value: str):
    from reportlab.lib.colors import HexColor
    return HexColor(value)


def font_key(size: int, bold: bool, mono: bool = False) -> str:
    return FONT_MONO if mono else (FONT_BOLD if bold else FONT_REGULAR)


def wrap_content(content: str, size: int, bold: bool, mono: bool, width_pt: float) -> list[str]:
    key = font_key(size, bold, mono)
    lines: list[str] = []
    for raw in content.split("\n"):
        if raw == "":
            lines.append("")
            continue
        words = raw.split(" ")
        current = ""
        for word in words:
            candidate = word if not current else current + " " + word
            if current and pdfmetrics.stringWidth(candidate, key, size) > width_pt:
                lines.append(current)
                current = word
            else:
                current = candidate
        if current:
            lines.append(current)
    return lines or [""]


class DeckBuilder:
    def __init__(self) -> None:
        self.prs = Presentation()
        self.prs.slide_width = Inches(W)
        self.prs.slide_height = Inches(H)
        self.prs.core_properties.title = "CRASHRIGHT AI — NH-16 Decision-Support PoC"
        self.prs.core_properties.subject = "Card 04 pitch deck: transparent secondary-transfer decision support"
        self.prs.core_properties.author = "CRASHRIGHT AI PoC"
        self.prs.core_properties.comments = "Decision support. Not a diagnosis. ER team to assess on arrival. Synthetic PoC capabilities; simulated benchmark; guided deployed workflow unverified."
        self.pdf = pdfcanvas.Canvas(str(PDF_OUT), pagesize=(PW, PH), pageCompression=1)
        self.pdf.setTitle("CRASHRIGHT AI — NH-16 Decision-Support PoC")
        self.pdf.setAuthor("CRASHRIGHT AI PoC")
        self.pdf.setSubject("Decision support. Not a diagnosis. ER team to assess on arrival. Synthetic PoC capabilities; simulated benchmark; guided deployed workflow unverified.")
        self.slide = None
        self.slide_number = 0
        self.links: list[dict] = []
        self.warnings: list[str] = []
        self.image_cache: dict[tuple, Path] = {}

    def new_slide(self, section: str, title: str | None = None, kicker: str | None = None, subtitle: str | None = None) -> None:
        if self.slide_number:
            self.pdf.showPage()
        self.slide_number += 1
        self.slide = self.prs.slides.add_slide(self.prs.slide_layouts[6])
        self.rect(0, 0, W, H, C["bg"], None, rounded=False)
        # Quiet command-center grid; content remains the highest-contrast layer.
        for x in (4.45, 8.88):
            self.line(x, 0, x, H, C["grid"], 0.35)
        for y in (2.5, 5.0):
            self.line(0, y, W, y, C["grid"], 0.35)
        self.rect(0, 0, W, 0.045, C["cyan"], None, rounded=False)
        self.text(0.55, 0.22, 5.8, 0.22, "CRASHRIGHT AI  /  NH-16 COMMAND CENTER", 8.5, C["cyan"], True, mono=True)
        self.text(9.0, 0.22, 3.75, 0.22, section.upper(), 8.5, C["muted"], True, align="right", mono=True)
        if title is not None:
            self.text(0.55, 0.62, 12.2, 0.28, (kicker or section).upper(), 9, C["cyan"], True, mono=True)
            self.text(0.55, 0.91, 12.2, 0.55, title, 25, C["white"], True)
            if subtitle:
                self.text(0.55, 1.46, 12.15, 0.34, subtitle, 10.5, C["muted"])
            self.line(0.55, 1.84, 12.78, 1.84, C["line"], 0.8)
        self.line(0.55, 7.08, 12.78, 7.08, C["line"], 0.7)
        self.text(0.55, 7.16, 10.9, 0.19, BANNER, 8.2, C["amber"], True)
        self.text(11.55, 7.15, 1.23, 0.2, f"{self.slide_number:02d} / 10", 8.5, C["muted"], True, align="right", mono=True)

    def finish_slide(self, notes: str) -> None:
        assert self.slide is not None
        full_notes = f"{TIMING}\n\n{notes.strip()}\n\nSAFETY: {BANNER} Synthetic PoC capabilities; simulated benchmark; pilot partner confirmation required."
        self.slide.notes_slide.notes_text_frame.text = full_notes

    def rect(self, x: float, y: float, w: float, h: float, fill: str | None, line: str | None = None, rounded: bool = True, line_width: float = 0.8):
        shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if rounded else MSO_SHAPE.RECTANGLE
        shape = self.slide.shapes.add_shape(shape_type, Inches(x), Inches(y), Inches(w), Inches(h))
        if rounded and shape_type == MSO_SHAPE.ROUNDED_RECTANGLE:
            try:
                shape.adjustments[0] = 0.08
            except Exception:
                pass
        if fill:
            shape.fill.solid(); shape.fill.fore_color.rgb = rgb(fill)
        else:
            shape.fill.background()
        if line:
            shape.line.color.rgb = rgb(line); shape.line.width = Pt(line_width)
        else:
            shape.line.fill.background()
        py = PH - (y + h) * 72
        self.pdf.setFillColor(rl_color(fill or C["bg"]))
        self.pdf.setStrokeColor(rl_color(line or fill or C["bg"]))
        self.pdf.setLineWidth(line_width)
        if rounded:
            self.pdf.roundRect(x * 72, py, w * 72, h * 72, min(w, h) * 72 * 0.10, stroke=1 if line else 0, fill=1 if fill else 0)
        else:
            self.pdf.rect(x * 72, py, w * 72, h * 72, stroke=1 if line else 0, fill=1 if fill else 0)
        return shape

    def line(self, x1: float, y1: float, x2: float, y2: float, color: str, width: float = 1.0) -> None:
        connector = self.slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(x1), Inches(y1), Inches(x2), Inches(y2))
        connector.line.color.rgb = rgb(color); connector.line.width = Pt(width)
        self.pdf.setStrokeColor(rl_color(color)); self.pdf.setLineWidth(width)
        self.pdf.line(x1 * 72, PH - y1 * 72, x2 * 72, PH - y2 * 72)

    def circle(self, x: float, y: float, d: float, fill: str, line: str | None = None, line_width: float = 1.0):
        shape = self.slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(x), Inches(y), Inches(d), Inches(d))
        shape.fill.solid(); shape.fill.fore_color.rgb = rgb(fill)
        if line:
            shape.line.color.rgb = rgb(line); shape.line.width = Pt(line_width)
        else:
            shape.line.fill.background()
        self.pdf.setFillColor(rl_color(fill)); self.pdf.setStrokeColor(rl_color(line or fill)); self.pdf.setLineWidth(line_width)
        self.pdf.ellipse(x * 72, PH - (y + d) * 72, (x + d) * 72, PH - y * 72, stroke=1 if line else 0, fill=1)
        return shape

    def text(self, x: float, y: float, w: float, h: float, content: str, size: int = 12, color: str | None = None,
             bold: bool = False, align: str = "left", valign: str = "top", mono: bool = False,
             margin: float = 0.0, italic: bool = False, alt: str | None = None):
        color = color or C["text"]
        lines = wrap_content(content, size, bold, mono, max(1, (w - 2 * margin) * 72))
        leading = size * 1.20
        needed = (len(lines) - 1) * leading + size
        if needed > h * 72 + 1:
            self.warnings.append(f"slide {self.slide_number}: text overflow risk {needed:.1f}pt > {h * 72:.1f}pt: {content[:80]!r}")
        box = self.slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
        if alt:
            try:
                box._element.xpath('.//p:cNvPr')[0].set('descr', alt)
            except Exception:
                pass
        tf = box.text_frame
        tf.clear(); tf.word_wrap = True
        tf.margin_left = tf.margin_right = Inches(margin)
        tf.margin_top = tf.margin_bottom = Inches(margin)
        tf.vertical_anchor = {"top": MSO_ANCHOR.TOP, "middle": MSO_ANCHOR.MIDDLE, "bottom": MSO_ANCHOR.BOTTOM}[valign]
        for idx, line_text in enumerate(lines):
            p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
            p.text = line_text
            p.space_before = Pt(0); p.space_after = Pt(0); p.line_spacing = 1.0
            p.alignment = {"left": PP_ALIGN.LEFT, "center": PP_ALIGN.CENTER, "right": PP_ALIGN.RIGHT}[align]
            for run in p.runs:
                run.font.name = FONT
                run.font.size = Pt(size)
                run.font.bold = bold
                run.font.italic = italic
                run.font.color.rgb = rgb(color)
        key = font_key(size, bold, mono)
        self.pdf.setFont(key, size); self.pdf.setFillColor(rl_color(color))
        box_top = PH - y * 72 - margin * 72
        box_height = h * 72 - 2 * margin * 72
        total = (len(lines) - 1) * leading + size
        if valign == "middle":
            baseline = box_top - (box_height - total) / 2 - size
        elif valign == "bottom":
            baseline = box_top - box_height + total - size
        else:
            baseline = box_top - size
        for line_text in lines:
            if align == "center":
                self.pdf.drawCentredString((x + w / 2) * 72, baseline, line_text)
            elif align == "right":
                self.pdf.drawRightString((x + w - margin) * 72, baseline, line_text)
            else:
                self.pdf.drawString((x + margin) * 72, baseline, line_text)
            baseline -= leading
        return box

    def fitted_image(self, path: Path, w: float, h: float, fit: str, bg: str) -> Path:
        px_w, px_h = max(16, round(w * 150)), max(16, round(h * 150))
        key = (str(path), px_w, px_h, fit, bg)
        if key in self.image_cache:
            return self.image_cache[key]
        out = DERIVED / f"img-{len(self.image_cache):02d}-{path.stem}.jpg"
        im = Image.open(path).convert("RGB")
        if fit == "cover":
            im = ImageOps.fit(im, (px_w, px_h), method=Image.Resampling.LANCZOS, centering=(0.5, 0.5))
        else:
            fitted = ImageOps.contain(im, (px_w, px_h), method=Image.Resampling.LANCZOS)
            im = Image.new("RGB", (px_w, px_h), bg)
            im.paste(fitted, ((px_w - fitted.width) // 2, (px_h - fitted.height) // 2))
        im.save(out, "JPEG", quality=88, optimize=True)
        self.image_cache[key] = out
        return out

    def image(self, path: Path, x: float, y: float, w: float, h: float, fit: str = "cover", bg: str = "#FFFFFF", alt: str = "") -> None:
        fitted = self.fitted_image(path, w, h, fit, bg)
        pic = self.slide.shapes.add_picture(str(fitted), Inches(x), Inches(y), Inches(w), Inches(h))
        if alt:
            try:
                pic._element.xpath('.//p:cNvPr')[0].set('descr', alt)
            except Exception:
                pass
        self.pdf.drawImage(str(fitted), x * 72, PH - (y + h) * 72, w * 72, h * 72, preserveAspectRatio=False, mask="auto")

    def button(self, x: float, y: float, w: float, h: float, label: str, url: str, accent: str = "cyan", size: int = 9.5) -> None:
        shape = self.rect(x, y, w, h, C["panel2"], C[accent], True, 1.1)
        try:
            shape._element.xpath('.//p:cNvPr')[0].set('descr', f"{label} button background")
        except Exception:
            pass
        label_box = self.text(x + 0.06, y, w - 0.12, h, label, size, C[accent], True, align="center", valign="middle", mono=True)
        # Hyperlink the visible label itself; an unlinked overlay would intercept
        # clicks intended for the background shape in PowerPoint.
        label_box.click_action.hyperlink.address = url
        try:
            label_box._element.xpath('.//p:cNvPr')[0].set('descr', f"{label}: {url}")
        except Exception:
            pass
        self.pdf.linkURL(url, (x * 72, PH - (y + h) * 72, (x + w) * 72, PH - y * 72), relative=0, thickness=0)
        self.links.append({"slide": self.slide_number, "label": label, "url": url})

    def pill(self, x: float, y: float, w: float, label: str, accent: str = "cyan", h: float = 0.30, size: int = 8.5) -> None:
        self.rect(x, y, w, h, C["panel2"], C[accent], True, 0.8)
        self.text(x + 0.04, y, w - 0.08, h, label, size, C[accent], True, align="center", valign="middle", mono=True)

    def save(self) -> None:
        self.prs.save(PPTX_OUT)
        self.pdf.save()
        (ASSETS / "deck-links.json").write_text(json.dumps(self.links, indent=2), encoding="utf-8")
        (ASSETS / "deck-layout-warnings.json").write_text(json.dumps(self.warnings, indent=2), encoding="utf-8")


def prepare_assets() -> None:
    CAPTURES.mkdir(parents=True, exist_ok=True)
    # Real recommendation-card crops from the full Playwright captures.
    # The 1600×700 region preserves the ranking header and the full score row.
    for source_name, target_name in (
        ("01-dispatcher-full.png", "01-dispatcher-ranked.png"),
        ("02-stale-flip-full.png", "02-stale-flip-ranked.png"),
    ):
        im = Image.open(CAPTURES / source_name).convert("RGB")
        crop = im.crop((0, 1750, im.width, 2450))
        crop.save(CAPTURES / target_name)
    qr_dir = ASSETS / "qr"
    qr_dir.mkdir(parents=True, exist_ok=True)

    def make_qr(target: str, path: Path) -> None:
        qr = qrcode.QRCode(version=None, error_correction=qrcode.constants.ERROR_CORRECT_M, box_size=12, border=4)
        qr.add_data(target); qr.make(fit=True)
        qr.make_image(fill_color="#05070D", back_color="#FFFFFF").save(path)

    qr_targets = [
        ("root", "Live product home", LIVE),
        ("dispatcher", "Dispatcher cockpit", COCKPIT),
        ("guided-stale-flip", "Guided stale-flip demo", STALE),
        ("simulation", "Simulated benchmark", SIM),
        ("audit", "Audit chain viewer", AUDIT),
        ("evidence", "Evidence and safety ledger", EVIDENCE),
        ("repository", "Source repository", REPO),
    ]
    manifest = []
    for slug, label, target in qr_targets:
        path = qr_dir / f"{slug}.png"
        make_qr(target, path)
        manifest.append({"slug": slug, "label": label, "target": target, "file": str(path.relative_to(ROOT))})
    make_qr(STALE, ASSETS / "qr-slide4.png")
    make_qr(LIVE, ASSETS / "qr-slide9.png")
    (ASSETS / "qr-manifest.json").write_text(json.dumps({"items": manifest, "slide_assets": [{"file": "docs/pitch-assets/qr-slide4.png", "target": STALE}, {"file": "docs/pitch-assets/qr-slide9.png", "target": LIVE}]}, indent=2) + "\n", encoding="utf-8")


def slide01(b: DeckBuilder) -> None:
    b.new_slide("Card 04 / Decision Support")
    b.pill(0.60, 0.82, 2.55, "CARD 04  •  DECISION-SUPPORT PoC", "amber", 0.34, 8.5)
    b.text(0.60, 1.38, 6.55, 0.78, "CRASHRIGHT AI", 34, C["white"], True)
    b.text(0.60, 2.22, 6.55, 1.10, "Rank hospitals by travel + capability mismatch + stale-record penalty.", 23, C["cyan"], True)
    b.text(0.60, 3.48, 6.45, 0.72, "Secondary-transfer decision support for the NH-16 Bhubaneswar–Cuttack–Khordha–Tangi corridor.", 13, C["text"])
    b.button(0.60, 4.52, 2.30, 0.52, "LIVE DEMO", LIVE, "emerald", 11)
    b.button(3.08, 4.52, 2.30, 0.52, "SOURCE REPO", REPO, "cyan", 11)
    b.text(0.60, 5.30, 6.50, 0.72, "Decision-support prototype  •  Simulated benchmark\nPilot partner confirmation required  •  Not a diagnosis", 11.5, C["muted"])
    b.rect(7.55, 0.88, 5.20, 5.72, C["panel"], C["line"])
    b.text(7.90, 1.20, 4.50, 0.30, "THREE SIGNALS. ONE INSPECTABLE SCORE.", 10, C["amber"], True, mono=True)
    for i, (num, title, body, accent) in enumerate([
        ("01", "TRAVEL", "Estimated corridor time; OSRM or labelled fallback.", "cyan"),
        ("02", "CAPABILITY", "Probable need versus verified hospital capability.", "emerald"),
        ("03", "FRESHNESS", "Per-field TTL, expiry and stale-record penalty.", "amber"),
    ]):
        y = 1.78 + i * 1.18
        b.circle(7.92, y, 0.48, C["panel2"], C[accent], 1.2)
        b.text(7.92, y, 0.48, 0.48, num, 10, C[accent], True, align="center", valign="middle", mono=True)
        b.text(8.62, y - 0.02, 3.65, 0.28, title, 13, C[accent], True, mono=True)
        b.text(8.62, y + 0.34, 3.65, 0.54, body, 11, C["text"])
    b.rect(7.90, 5.48, 4.50, 0.72, C["panel2"], C["cyan"])
    b.text(8.05, 5.48, 4.20, 0.72, "Dispatcher confirms; ER team assesses on arrival.", 11.5, C["white"], True, valign="middle")
    b.finish_slide("""
TALK TRACK — 20-SECOND PROBLEM / PART 1 (10 seconds; slides 1–2 total 20 seconds)
“Secondary transfer can begin with a reasonable but incomplete choice: nearest. CRASHRIGHT AI adds capability mismatch and record freshness to travel, without taking the decision away from the dispatcher.”

Q&A DEFENSE
• Why not simply nearest? Nearest minimises only travel; it can hide a critical capability gap or expired evidence. The trade-off must be visible.
• Is this first in world? No. No structured novelty or comparator review has been completed; no uniqueness claim is made.
• What does Live mean here? It is the canonical demo target. Deployed browser capture and incognito verification are reported separately; local captures are not deployed proof.
""")


def slide02(b: DeckBuilder) -> None:
    b.new_slide("Problem / Corridor", "The nearest bed can be the wrong destination.", "02 / THE SECONDARY-TRANSFER TRAP", "A destination chosen only for proximity can create a second journey. Decide the receiving destination before departure.")
    steps = [
        ("01", "NEAREST DISPATCH", "Travel is minimised; capability evidence is not the objective.", "cyan"),
        ("02", "MISMATCH FOUND", "A probable critical need is unavailable, expired or unverified.", "amber"),
        ("03", "SECOND TRANSFER", "The crew must re-plan after departure; delay becomes visible.", "crimson"),
    ]
    for i, (num, title, body, accent) in enumerate(steps):
        y = 2.10 + i * 1.40
        b.rect(0.60, y, 4.70, 1.12, C["panel"], C[accent])
        b.text(0.82, y + 0.16, 0.52, 0.35, num, 16, C[accent], True, mono=True)
        b.text(1.48, y + 0.14, 3.55, 0.28, title, 12, C[accent], True, mono=True)
        b.text(1.48, y + 0.50, 3.55, 0.48, body, 10.5, C["text"])
        if i < 2:
            b.line(2.95, y + 1.12, 2.95, y + 1.40, C["dim"], 1.4)
    b.rect(5.65, 2.02, 7.10, 4.40, C["panel"], C["line"])
    b.text(5.95, 2.25, 6.50, 0.28, "NH-16  /  SPATIAL SCHEMATIC — NOT TO SCALE", 9.5, C["cyan"], True, mono=True)
    nodes = [(6.35, 4.95, "TANGI"), (7.75, 4.25, "KHORDHA"), (9.70, 3.35, "BHUBANESWAR"), (11.55, 2.45, "CUTTACK")]
    for i in range(len(nodes) - 1):
        x1, y1, _ = nodes[i]; x2, y2, _ = nodes[i + 1]
        b.line(x1 + 0.16, y1 + 0.16, x2 + 0.16, y2 + 0.16, C["cyan"], 3.0)
    for idx, (x, y, name) in enumerate(nodes):
        accent = C["emerald"] if name == "BHUBANESWAR" else C["cyan"]
        b.circle(x, y, 0.32, C["bg"], accent, 2.0)
        b.text(x - 0.42, y + 0.40, 1.35 if name != "BHUBANESWAR" else 1.85, 0.28, name, 9, C["white"], True, mono=True)
    b.rect(6.05, 5.72, 6.30, 0.48, C["panel2"], C["emerald"])
    b.text(6.15, 5.72, 6.10, 0.48, "DESTINATION DECIDED BEFORE DEPARTURE", 11, C["emerald"], True, align="center", valign="middle", mono=True)
    b.text(0.60, 6.52, 12.15, 0.30, "No crash-burden statistic is inserted: exact MoRTH edition / table / page / URL remain UNVERIFIED.", 9.5, C["dim"])
    b.finish_slide("""
TALK TRACK — 20-SECOND PROBLEM / PART 2 (10 seconds; slides 1–2 total 20 seconds)
“Across Bhubaneswar, Cuttack, Khordha and Tangi, the trap is nearest-first dispatch followed by a capability surprise. The receiving destination must be decided before departure.”

Q&A DEFENSE
• Why not nearest? The heuristic can accept additional estimated travel when that avoids a critical mismatch; the simulation’s positive delta is therefore a trade-off, not a hidden failure.
• Are corridor crash numbers proven? No. MoRTH fields are intentionally blank and UNVERIFIED; no burden statistic is claimed.
• Is the map live routing? No. It is a spatial schematic. OSRM or the labelled deterministic fallback supplies estimates in the product.
""")


def slide03(b: DeckBuilder) -> None:
    b.new_slide("Solution / Workflow", "Every handoff is explainable. A human signs.", "03 / INTAKE → NEEDS → RANK → CONFIRM → AUDIT", "Three intake paths preserve uncertainty; the interface exposes probable needs, score rows, override reasons and the ER handoff.")
    columns = [0.55, 3.05, 5.55, 8.05, 10.55]
    widths = [2.25, 2.25, 2.25, 2.25, 2.23]
    titles = ["1  INTAKE", "2  PROBABLE NEEDS", "3  RANKED BREAKDOWN", "4  HUMAN OVERRIDE", "5  HANDOFF + AUDIT"]
    accents = ["cyan", "emerald", "cyan", "amber", "emerald"]
    for x, w, title, accent in zip(columns, widths, titles, accents):
        b.rect(x, 2.05, w, 3.30, C["panel"], C["line"])
        b.text(x + 0.14, 2.22, w - 0.28, 0.42, title, 9.5, C[accent], True, mono=True)
    b.text(0.72, 2.86, 1.92, 1.90, "WEB 3-TAP\n\nSMS NUMERIC\nsimulator only\n\nOPERATOR\nscript not approved", 11, C["text"], True)
    b.text(0.72, 4.90, 1.92, 0.30, "No names • phones • plates", 8.5, C["muted"])
    b.text(3.22, 2.82, 1.92, 1.60, "CT  /  HIGH\nOrthopaedics  /  HIGH\nTraumaBay  /  HIGH", 11, C["white"], True)
    b.text(3.22, 4.48, 1.92, 0.66, "Recorded demo: 3 needs\nMissing evidence: 0\nUnknown ≠ “no” in other intakes", 9, C["muted"])
    b.text(5.72, 2.80, 1.92, 0.30, "AFTER CT EXPIRY", 9, C["crimson"], True, mono=True)
    b.text(5.72, 3.20, 1.92, 1.40, "KIMS\n8.8 + 0 + 0 = 8.8\n\nAIIMS • BLOCKED\n0 + 25 + 10 = 35", 10.5, C["text"], mono=True)
    b.text(5.72, 4.86, 1.92, 0.32, "travel + mismatch + stale", 8.3, C["dim"])
    b.text(8.22, 2.82, 1.92, 1.70, "Dispatcher confirms\nor selects a reason:\n\n• Judgement\n• Direct verification\n• Transport constraint\n• No alternative", 9.7, C["text"])
    b.text(8.22, 4.88, 1.92, 0.30, "PoC attestation ≠ auth", 8.5, C["crimson"], True)
    b.text(10.72, 2.82, 1.90, 1.60, "PRINTABLE ER HANDOFF\n\nSHA-256 HASH CHAIN\n\nRandom incident ID\nNo precise location in audit", 10, C["text"], True)
    b.text(10.72, 4.88, 1.90, 0.30, "Tamper evidence ≠ prevention", 8.3, C["amber"])
    for x in (2.82, 5.32, 7.82, 10.32):
        b.line(x, 3.68, x + 0.20, 3.68, C["dim"], 1.5)
    b.rect(0.55, 5.62, 12.23, 0.92, C["panel2"], C["line"])
    b.text(0.75, 5.80, 11.85, 0.52, "PRIVACY BOUNDARY  /  Random ID + approximate corridor origin only. No patient names, phone numbers, photos or plate numbers. DPDP status: UNVERIFIED — legal review required.", 10.5, C["amber"], True, valign="middle")
    b.finish_slide("""
TALK TRACK — 70-SECOND SOLUTION/LIVE FLOW (12 seconds; slides 3–8 total 70 seconds)
“Web three-tap, numeric SMS simulation and operator intake feed probable needs with strength and missing evidence. The ranking exposes each score; a dispatcher confirms or gives an override reason before the ER handoff and hash-chain event.”

Q&A DEFENSE
• Is the classifier a diagnosis? No. It maps mechanism and observations to probable capability needs, strength and missing evidence. A dispatcher or medical officer must confirm.
• What privacy is implemented? Random incident IDs and approximate origins; no names, phones, photos or plates are requested; precise location is excluded from audit payloads. DPDP, retention and security review remain UNVERIFIED.
• Can an override be abused? The PoC records a reason and audit event but does not authenticate dispatchers; production authorisation is required.
• Does SMS integrate with 108? No. It is a synthetic numeric grammar; no message is sent.
""")


def slide04(b: DeckBuilder) -> None:
    b.new_slide("Live Demo / Judge Test", "Judges: break the recommendation in three steps.", "04 / REAL LOCAL UI CAPTURES + CLICKABLE LIVE TARGETS", "Playwright captured the local production-source UI with synthetic data. Independent web fetch reached the public routes; guided deployed completion remains unverified.")
    b.text(0.60, 2.00, 3.90, 0.24, "BEFORE  /  AIIMS RANKS FIRST", 9, C["emerald"], True, mono=True)
    b.image(CAPTURES / "01-dispatcher-ranked.png", 0.60, 2.30, 3.90, 1.72, "cover", alt="Local Playwright capture before CT expiry with AIIMS recommended")
    b.text(4.72, 2.00, 3.90, 0.24, "AFTER  /  CT EXPIRES → KIMS", 9, C["crimson"], True, mono=True)
    b.image(CAPTURES / "02-stale-flip-ranked.png", 4.72, 2.30, 3.90, 1.72, "cover", alt="Local Playwright capture after CT expiry with KIMS recommended")
    b.text(0.60, 4.08, 8.02, 0.28, "LOCAL BUILD  •  PLAYWRIGHT CAPTURE  •  SYNTHETIC PoC DATA  •  FALLBACK TRAVEL", 8.5, C["amber"], True, mono=True)
    b.rect(0.60, 4.48, 8.02, 0.68, C["panel"], C["line"])
    b.text(0.82, 4.48, 7.58, 0.68, "Recorded local result: AIIMS 0 + 25 + 10 = 35 / blocked; KIMS 8.8 + 0 + 0 = 8.8 / recommended. Confirmation 201; local audit VALID.", 10, C["text"], valign="middle")
    b.rect(0.60, 5.38, 8.02, 0.64, C["panel2"], C["cyan"])
    b.text(0.82, 5.38, 7.58, 0.64, "Demonstration video supplied separately: CRASHRIGHT_AI_Demo.mp4 + English SRT captions.", 10.5, C["cyan"], True, valign="middle")
    b.text(0.60, 6.20, 8.02, 0.40, "Real local UI captures + labelled stills in the video  •  Not deployed-browser end-to-end proof.", 9, C["dim"])
    b.rect(8.90, 2.00, 3.88, 4.62, C["panel"], C["line"])
    b.text(9.12, 2.20, 3.44, 0.28, "THREE-STEP JUDGE TEST", 10, C["cyan"], True, mono=True)
    b.text(9.12, 2.62, 3.44, 1.18, "1  Cockpit → create → rank\n2  Stale flip → expiry → rerank\n3  Confirm → handoff → audit", 10.5, C["white"], True)
    b.button(9.12, 3.88, 1.62, 0.42, "COCKPIT", COCKPIT, "cyan", 8.5)
    b.button(10.88, 3.88, 1.62, 0.42, "STALE FLIP", STALE, "crimson", 8.5)
    b.button(9.12, 4.42, 1.62, 0.42, "SIMULATION", SIM, "emerald", 8)
    b.button(10.88, 4.42, 1.62, 0.42, "AUDIT", AUDIT, "amber", 8.5)
    b.image(ASSETS / "qr-slide4.png", 9.12, 5.06, 1.30, 1.30, "contain", "#FFFFFF", "QR code for the guided stale-flip demo")
    b.text(10.58, 5.08, 1.92, 0.86, "Scan for guided\nstale-flip demo\n(requires internet).", 9.2, C["text"], True, valign="middle")
    b.text(10.58, 6.00, 1.92, 0.38, "Direct guided route", 8, C["dim"], mono=True)
    b.finish_slide("""
TALK TRACK — 70-SECOND SOLUTION/LIVE FLOW (20 seconds; slides 3–8 total 70 seconds)
“In the recorded local build, AIIMS ranks first. Expiring its synthetic CT record adds 25 mismatch and 10 staleness, blocks AIIMS while an alternative exists, and moves KIMS to first. The dispatcher confirms; the handoff and local eight-event audit are shown.”

JUDGE TEST
1. Open Cockpit; create the prefilled synthetic intake and rank.
2. Open Stale flip; observe the two-second expiry and rerank; re-verify afterward if using persistent storage.
3. Confirm or override with a reason; open the printable handoff; verify the global audit chain.

Q&A DEFENSE
• Is this deployed proof? No. These are real local Playwright captures. Deployed browser access failed with ERR_CONNECTION_CLOSED; no deployed guided stale/confirm/handoff workflow was completed by this session. Public audit events alone are not interactive end-to-end proof.
• Did the local workflow work? Yes: intake 201, initial rank 200, expiry/rerank 200, confirmation 201, printable handoff captured, and eight local events VALID.
• Does expiry contact a hospital? No. It changes synthetic PoC seed state and appends an audit event.
""")


def slide05(b: DeckBuilder) -> None:
    b.new_slide("Model / Safety", "Transparent heuristic. Explicit assumptions.", "05 / COST, TTL, GOLDEN HOUR, PRIVACY", "The score is a minute-equivalent routing heuristic with explicit fallbacks—not money, a diagnosis or measured clinical risk.")
    b.rect(0.60, 2.02, 12.18, 0.88, C["panel2"], C["cyan"], True, 1.3)
    b.text(0.82, 2.02, 11.74, 0.88, "total = travel + min(mismatch, 50) + min(staleness, 30)", 23, C["white"], True, align="center", valign="middle", mono=True)
    b.text(0.70, 3.08, 5.85, 0.56, "Minute-equivalent score, not money or measured clinical risk. Penalty values, 50/30 caps and TTLs are ASSUMPTIONS—not clinically validated parameters.", 10.5, C["muted"])
    b.rect(0.60, 3.78, 3.85, 1.18, C["panel"], C["amber"])
    b.text(0.82, 3.96, 3.40, 0.30, "60-MINUTE GOLDEN HOUR", 12, C["amber"], True, mono=True)
    b.text(0.82, 4.34, 3.40, 0.42, "ASSUMPTION  /  routing flag only; not a promise or disqualification.", 9.5, C["text"])
    b.rect(4.65, 3.78, 3.85, 1.18, C["panel"], C["crimson"])
    b.text(4.87, 3.96, 3.40, 0.30, "UNSTABLE-INPUT FLAG", 12, C["crimson"], True, mono=True)
    b.text(4.87, 4.34, 3.40, 0.50, "Unstable-input flag prefers fresh TraumaBay + BloodBank; not proof of clinical readiness.", 9.2, C["text"])
    b.rect(8.70, 3.08, 4.08, 1.88, C["panel"], C["line"])
    b.text(8.92, 3.28, 3.64, 0.28, "HASH CHAIN + PRIVACY", 10, C["emerald"], True, mono=True)
    b.text(8.92, 3.68, 3.64, 1.10, "Canonical sorted JSON • prev_hash • SHA-256\nRandom ID • no precise audit location\nNo names / phones / photos / plates\nTamper evidence ≠ tamper prevention\nDPDP: UNVERIFIED — legal review", 9.3, C["text"])
    b.text(0.60, 5.20, 7.90, 0.28, "CAPABILITY TTL POLICY  /  ASSUMPTION UNTIL ASSIGNED + VERIFIED", 10, C["cyan"], True, mono=True)
    ttl = [("ICU", "30m"), ("CT", "4h"), ("Neurosurgery / Burns", "24h"), ("Blood Bank", "12h"), ("Orthopaedics", "24h"), ("Paediatric", "24h"), ("Trauma Bay", "12h")]
    for i, (service, value) in enumerate(ttl):
        x = 0.60 + (i % 4) * 1.98
        y = 5.60 + (i // 4) * 0.62
        b.rect(x, y, 1.80, 0.50, C["panel"], C["line"])
        b.text(x + 0.10, y + 0.07, 1.18, 0.36, service, 8.8, C["text"], True, valign="middle")
        b.text(x + 1.22, y + 0.07, 0.48, 0.36, value, 10, C["amber"], True, align="right", valign="middle", mono=True)
    b.rect(8.70, 5.20, 4.08, 1.34, C["panel"], C["amber"])
    b.text(8.92, 5.38, 3.64, 0.28, "TTL OWNERSHIP", 10, C["amber"], True, mono=True)
    b.text(8.92, 5.76, 3.64, 0.60, "Proposed hospital field owner verifies; medical director / 108 partner approves policy. Seed values have no operational owner yet.", 9.5, C["text"])
    b.finish_slide("""
TALK TRACK — 70-SECOND SOLUTION/LIVE FLOW (10 seconds; slides 3–8 total 70 seconds)
“Cost is travel plus mismatch plus staleness, with visible caps. Sixty minutes is only an assumption. The unstable-input flag prefers fresh TraumaBay and BloodBank, not proof of clinical readiness; every TTL needs an owner and direct verification.”

Q&A DEFENSE
• Who owns TTLs? A proposed hospital capability owner verifies each field; the medical director and 108 partner approve policy. Current values are unowned PoC assumptions.
• What does cost mean? A minute-equivalent heuristic score, not INR and not measured clinical risk. Penalty values and 50/30 caps require validation; the implemented formula adds travel plus the two capped components directly.
• What if no capable hospital exists? No automatic destination. Expose blocked reasons and require dispatcher escalation plus a reason-coded audited override. The unstable-input preference is software only, not evidence of clinical stabilisation readiness.
• Is the Golden Hour proven? No. Sixty minutes is a routing-flag ASSUMPTION, not a clinical promise or destination disqualification.
• Is the hash chain tamper-proof? No. It provides tamper evidence; production needs identity, access control, retention, replication and external anchoring.
• Is privacy/compliance solved? No. Data minimisation is designed in, but DPDP, retention, consent, security and breach processes require qualified review.
""")


def slide06(b: DeckBuilder) -> None:
    b.new_slide("Simulation / Evidence", "Seed 108 tests the heuristic—not patients.", "06 / 100-CASE DETERMINISTIC SOFTWARE BENCHMARK", "SIMULATED PoC BENCHMARK — NOT CLINICAL VALIDATION.")
    b.pill(0.60, 2.00, 5.30, "SIMULATED  •  NOT CLINICAL VALIDATION", "amber", 0.34, 9)
    metrics = [("Mismatch avoided", 98.21, "55 / 56 eligible", C["emerald"]), ("Golden-hour violations", 0.0, "0 / 100", C["amber"]), ("Simulated transfer-risk exposure reduction", 98.21, "55 / 56 eligible", C["cyan"])]
    for i, (label, value, note, accent) in enumerate(metrics):
        y = 2.62 + i * 1.12
        b.text(0.60, y, 5.70, 0.30, label.upper(), 9.5, C["text"], True, mono=True)
        b.rect(0.60, y + 0.38, 4.70, 0.28, C["panel2"], None, True)
        if value > 0:
            b.rect(0.60, y + 0.38, 4.70 * value / 100, 0.28, accent, None, True)
        b.text(5.42, y + 0.24, 1.10, 0.48, f"{value:.2f}%", 15, accent, True, align="right", valign="middle", mono=True)
        b.text(0.60, y + 0.72, 4.70, 0.24, note, 8.5, C["dim"], mono=True)
    b.rect(6.65, 2.00, 2.75, 1.50, C["panel"], C["cyan"])
    b.text(6.88, 2.20, 2.30, 0.26, "AVG TRAVEL DELTA", 9.5, C["cyan"], True, mono=True)
    b.text(6.88, 2.58, 2.30, 0.48, "+12.82 min", 23, C["white"], True, mono=True)
    b.text(6.88, 3.10, 2.30, 0.24, "Additional estimated travel", 8.5, C["muted"])
    b.rect(9.62, 2.00, 3.16, 1.50, C["panel"], C["emerald"])
    b.text(9.85, 2.20, 2.70, 0.26, "NO RECOMMENDATION", 9.5, C["emerald"], True, mono=True)
    b.text(9.85, 2.58, 2.70, 0.48, "0 cases", 23, C["white"], True, mono=True)
    b.text(9.85, 3.10, 2.70, 0.24, "In this synthetic run", 8.5, C["muted"])
    b.rect(6.65, 3.78, 6.13, 2.50, C["panel"], C["line"])
    b.text(6.90, 4.00, 5.65, 0.28, "READ THE DENOMINATOR + TRADE-OFF", 10, C["amber"], True, mono=True)
    b.text(6.90, 4.42, 5.65, 1.56, "• Mismatch avoidance: NEAREST lacks a HIGH critical need; CRASHRIGHT covers every HIGH need within the 60-minute ASSUMPTION.\n• Positive delta = CRASHRIGHT minus NEAREST travel; additional minutes can be intentional.\n• Surrogate reduction is model-driven; it is not mortality, transfer outcome or clinical effectiveness.", 10, C["text"])
    b.text(0.60, 6.48, 12.18, 0.28, "mulberry32 seed 108  •  100 synthetic cases  •  fixed capability time  •  repeatable expiry overlay  •  haversine fallback only  •  no network / no patient outcomes", 8.8, C["dim"], mono=True)
    b.finish_slide("""
TALK TRACK — 70-SECOND SOLUTION/LIVE FLOW (10 seconds; slides 3–8 total 70 seconds)
“Seed 108 runs 100 synthetic cases. It records 98.21 percent mismatch avoidance, 12.82 minutes additional average travel and zero violations under the assumed Golden Hour. These are software surrogates, not clinical validation.”

Q&A DEFENSE
• Is this clinical validation? No. It is a deterministic synthetic software benchmark using the same heuristic and capability assumptions; it measures no patient outcome.
• Why can results look favourable? Capable alternatives, corridor geometry and the seed can produce high surrogate values. They are properties of the model, not measured performance.
• Why not nearest? The comparator minimises travel only. CRASHRIGHT can trade additional estimated travel for capability coverage; +12.82 minutes is disclosed.
• Is zero Golden-hour violations a promise? No. It is zero under the 60-minute ASSUMPTION in these 100 simulated cases.
""")


def slide07(b: DeckBuilder) -> None:
    b.new_slide("PoC / Evidence Ledger", "Working software, with the evidence gaps left visible.", "07 / FULL-STACK PoC + PUBLICATION GATES", "Recorded workspace checks are reproducible; assumptions, unverified citations and missing production controls remain explicit.")
    b.rect(0.60, 2.02, 4.00, 4.56, C["panel"], C["line"])
    b.text(0.84, 2.24, 3.52, 0.28, "WORKING FULL-STACK PoC", 10, C["cyan"], True, mono=True)
    b.text(0.84, 2.70, 3.52, 1.22, "Next.js 16.5.3  •  React 19.3.1\nStrict TypeScript  •  13 API routes\nSupabase or labelled memory store\n8 hospitals  /  64 synthetic capabilities", 10.5, C["text"])
    b.rect(0.84, 4.12, 3.52, 1.18, C["panel2"], C["emerald"])
    b.text(1.02, 4.28, 3.16, 0.38, "30 / 30 TESTS PASSED", 17, C["emerald"], True, mono=True)
    b.text(1.02, 4.74, 3.16, 0.38, "7 files  •  strict typecheck  •  build passed\nnpm audit: 0 vulnerabilities", 9, C["text"])
    b.text(0.84, 5.58, 3.52, 0.70, "Verified in this workspace on 18 Dec 2026. Tests cover classifier, TTL, routing, handoff, audit, SMS and deterministic simulation.", 9.2, C["muted"])
    b.rect(4.84, 2.02, 7.94, 3.54, C["panel"], C["line"])
    b.text(5.08, 2.22, 7.46, 0.28, "ASSUMPTION / UNVERIFIED EVIDENCE LEDGER", 10, C["amber"], True, mono=True)
    ledger = [
        ("Capabilities", "SYNTHETIC — verify directly with hospital"),
        ("Weights / TTL / Golden Hour", "ASSUMPTION — operational validation required"),
        ("MoRTH burden citations", "UNVERIFIED — edition / table / page / URL blank"),
        ("DPDP Act + rules", "UNVERIFIED — qualified legal review required"),
        ("Novelty + comparators", "NOT COMPLETED — no first-in-world claim"),
        ("Guided deployed workflow", "UNVERIFIED — local end-to-end only"),
        ("Auth / authorisation / rate limits", "NOT COMPLETE — production hardening gate"),
    ]
    for i, (topic, status) in enumerate(ledger):
        y = 2.68 + i * 0.39
        b.text(5.08, y, 2.85, 0.30, topic, 9.3, C["text"], True, valign="middle")
        b.text(8.02, y, 4.48, 0.30, status, 9.1, C["amber"] if i < 5 else C["crimson"], valign="middle")
        if i < len(ledger) - 1:
            b.line(5.08, y + 0.34, 12.50, y + 0.34, C["grid"], 0.5)
    b.rect(4.84, 5.80, 7.94, 0.78, C["panel2"], C["crimson"])
    b.text(5.08, 5.80, 7.46, 0.78, "NOVELTY SEARCH STATEMENT  /  No structured novelty or comparator review completed. Absence of a reviewed comparator is not evidence that no comparator exists. No first-in-category or uniqueness claim.", 9.5, C["white"], True, valign="middle")
    b.button(10.77, 6.66, 2.01, 0.34, "EVIDENCE", EVIDENCE, "amber", 8)
    b.finish_slide("""
TALK TRACK — 70-SECOND SOLUTION/LIVE FLOW (8 seconds; slides 3–8 total 70 seconds)
“The full-stack PoC passes 30 tests, strict typecheck and production build. The evidence ledger keeps synthetic capabilities, assumptions, blank citations, legal review and novelty search visible instead of hiding them.”

Q&A DEFENSE
• Is this first in world or first in category? No such claim is made. No structured novelty/comparator review has been completed.
• Is the benchmark clinical evidence? No. It is simulated software evidence only; no mortality or patient-outcome benefit is claimed.
• Is production security complete? No. Authentication, dispatcher authorisation, rate limits, retention, monitoring and incident response remain gates.
• What is deployed versus local? Public deployed API/audit fetches are reported separately. The complete stale/confirm/handoff capture is local; deployed completion is UNVERIFIED.
""")


def slide08(b: DeckBuilder) -> None:
    b.new_slide("Adoption / Cost", "Pilot inside the existing 108 workflow—not around it.", "08 / PROPOSED ADOPTION + INR ASSUMPTIONS", "No live 108 integration is claimed. Partners, permissions and operational ownership come before any pilot.")
    adopters = [
        ("108 CONTROL ROOM", "Dispatcher review, destination confirmation, override governance.", "cyan"),
        ("STATE EMS", "Corridor protocol, training, travel-time and escalation review.", "emerald"),
        ("DISTRICT ROAD SAFETY CELL", "Local convening, road-safety oversight and replication support.", "amber"),
    ]
    for i, (title, body, accent) in enumerate(adopters):
        x = 0.60 + i * 4.10
        b.rect(x, 2.02, 3.88, 1.34, C["panel"], C[accent])
        b.text(x + 0.20, 2.22, 3.48, 0.28, title, 10, C[accent], True, mono=True)
        b.text(x + 0.20, 2.64, 3.48, 0.52, body, 10, C["text"])
    b.rect(0.60, 3.60, 12.18, 0.62, C["panel2"], C["emerald"])
    b.text(0.82, 3.60, 11.74, 0.62, "PROPOSED LAPTOP + FREE STACK  •  HARDWARE + PERMISSIONS REQUIRE PARTNER CONFIRMATION", 11, C["emerald"], True, align="center", valign="middle", mono=True)
    b.rect(0.60, 4.48, 6.10, 2.10, C["panel"], C["line"])
    b.text(0.84, 4.68, 5.62, 0.28, "OPTIONAL PILOT CASH ASSUMPTIONS  /  INR", 10, C["cyan"], True, mono=True)
    costs = [("Optional recording tripod — not required", "₹500–1,500"), ("Data", "₹150"), ("Contingency", "₹500"), ("Indicative subtotal", "₹1,150–2,150")]
    for i, (label, value) in enumerate(costs):
        y = 5.08 + i * 0.35
        b.text(0.84, y, 4.10, 0.28, label, 9.5, C["text"], bold=(i == 3), valign="middle")
        b.text(5.00, y, 1.42, 0.28, value, 10, C["amber"] if i < 3 else C["white"], True, align="right", valign="middle", mono=True)
    b.rect(6.94, 4.48, 5.84, 2.10, C["panel"], C["amber"])
    b.text(7.18, 4.68, 5.36, 0.28, "UNPRICED + REQUIRED BEFORE PILOT", 10, C["amber"], True, mono=True)
    b.text(7.18, 5.10, 5.36, 1.20, "STAFF  •  TRAVEL  •  LEGAL  — UNPRICED\n\nControl-room + hospital permissions; medical-director script and local-language sign-off; capability owners; security / privacy review. Free stack ≠ ₹0 pilot cost.", 10, C["text"])
    b.finish_slide("""
TALK TRACK — 70-SECOND SOLUTION/LIVE FLOW (10 seconds; slides 3–8 total 70 seconds)
“The proposed pilot could use an existing laptop and free stack inside a 108 control room, State EMS and district road-safety workflow. Hardware, costs and permissions require partner confirmation; staff, travel and legal work remain unpriced.”

Q&A DEFENSE
• Is 108 integrated? No. This is proposed adoption only; no live 108, SMS gateway, HMIS or ADT integration is claimed.
• Is the pilot zero cost? No. Free stack does not mean ₹0. Optional cash assumptions total ₹1,150–2,150; staff, travel and legal are unpriced.
• Is the tripod required? No. It is optional recording equipment only; workflow hardware requirements remain for partner confirmation.
• What permissions are required? Control-room and hospital partners, medical-director script/translation approval, capability verification ownership, and legal/security/privacy review.
""")


def slide09(b: DeckBuilder) -> None:
    b.new_slide("Replication / Links", "Replicate the corridor before scaling the claim.", "09 / PARTNER → VERIFY → PILOT → LATER INTEGRATION", "Each corridor needs its own road network, hospital matrix, TTL policy and qualified local-language review.")
    steps = [
        ("01", "PARTNER + PERMISSIONS", "Identify control-room owner → agree scope", "cyan"),
        ("02", "ROAD NETWORK", "Per-corridor OSRM / OSM; validate travel estimates", "cyan"),
        ("03", "HOSPITAL MATRIX", "Direct capability verification + timestamps", "emerald"),
        ("04", "POLICY + LANGUAGE", "TTL owners; medical + local-language review", "amber"),
        ("05", "PILOT VERIFICATION", "Observe workflow → later HMIS / ADT only if approved", "emerald"),
    ]
    for i, (num, title, body, accent) in enumerate(steps):
        y = 2.00 + i * 0.91
        b.rect(0.60, y, 7.15, 0.74, C["panel"], C["line"])
        b.text(0.80, y + 0.15, 0.44, 0.36, num, 13, C[accent], True, mono=True)
        b.text(1.38, y + 0.10, 2.10, 0.24, title, 9.5, C[accent], True, mono=True)
        b.text(3.48, y + 0.10, 4.02, 0.50, body, 9.5, C["text"], valign="middle")
    b.rect(8.02, 2.00, 4.76, 3.20, C["panel"], C["line"])
    b.text(8.26, 2.20, 4.28, 0.28, "OPEN THE EVIDENCE", 10, C["cyan"], True, mono=True)
    b.button(8.26, 2.68, 1.98, 0.48, "LIVE", LIVE, "emerald", 10)
    b.button(10.52, 2.68, 1.98, 0.48, "REPO", REPO, "cyan", 10)
    b.button(8.26, 3.36, 1.98, 0.48, "SIMULATION", SIM, "emerald", 8.5)
    b.button(10.52, 3.36, 1.98, 0.48, "AUDIT", AUDIT, "amber", 10)
    b.button(8.26, 4.04, 4.24, 0.48, "EVIDENCE LEDGER", EVIDENCE, "crimson", 9)
    b.text(8.26, 4.74, 4.24, 0.26, "All controls are rounded-rectangle hyperlinks in the PPTX.", 8.3, C["dim"])
    b.rect(8.02, 5.44, 4.76, 1.18, C["panel"], C["line"])
    b.image(ASSETS / "qr-slide9.png", 8.26, 5.58, 0.90, 0.90, "contain", "#FFFFFF", "QR code for the canonical live demo")
    b.text(9.38, 5.56, 3.10, 0.52, "Scan for live demo\n(requires internet).", 10, C["text"], True, valign="middle")
    b.text(9.38, 6.14, 3.10, 0.26, "Canonical root URL", 8, C["dim"], mono=True)
    b.finish_slide("""
TALK TRACK — 30-SECOND IMPACT/NEXT / PART 1 (15 seconds; slides 9–10 total 30 seconds)
“Next is replication, not a scaling claim: a partner owner and permissions, per-corridor OSRM or OSM validation, a directly verified hospital matrix, owned TTLs and qualified local-language review. Pilot verification comes before any later HMIS or ADT decision.”

Q&A DEFENSE
• What must be replicated? Road network and travel estimates, hospital capabilities, verification timestamps, TTL ownership, dispatcher workflow and local-language review for each corridor.
• Is HMIS/ADT included now? No. It is a later, separately approved integration decision after pilot verification.
• Where is the partner contact? Not yet provided; no address has been invented.
• Are the links verified? Independent web fetch reached all seven unique targets on 18 Dec 2026. Fresh incognito Chromium checks failed in this sandbox, and fetched dynamic pages did not prove guided completion; neither result is represented as an incognito pass.
""")


def slide10(b: DeckBuilder) -> None:
    b.new_slide("Team / Ask", "Three partners to turn a PoC into a governed pilot.", "10 / DELIVERY + GOVERNANCE GAPS", "Decision-support prototype  •  Simulated benchmark  •  Pilot partner confirmation required  •  ER assessment on arrival")
    b.text(0.60, 2.00, 12.18, 0.26, "BUILD / Repository owner: priyanshu098-tech  •  Clinical, 108 + legal reviewers: not yet named", 9.5, C["muted"], True, mono=True)
    for i, role in enumerate(["REPOSITORY OWNER\npriyanshu098-tech", "CLINICAL ADVISOR\nREVIEW NOT COMPLETED", "108 + LEGAL REVIEWERS\nNOT YET NAMED"]):
        x = 0.60 + i * 4.10
        b.rect(x, 2.38, 3.88, 0.68, C["panel"], C["line"])
        b.text(x + 0.16, 2.38, 3.56, 0.68, role, 9.2, C["text"], True, align="center", valign="middle", mono=True)
    asks = [
        ("01", "PILOT PARTNER", "108 control room or PWD–NHAI division.\nConfirm corridor, dispatcher owner and permissions.", "cyan"),
        ("02", "MEDICAL DIRECTOR", "Sign off intake script, escalation language and local-language review.", "amber"),
        ("03", "CAPABILITY WORKFLOW", "Named hospital verifiers, direct evidence, TTL owners and re-verification cadence.", "emerald"),
    ]
    for i, (num, title, body, accent) in enumerate(asks):
        x = 0.60 + i * 4.10
        b.rect(x, 3.38, 3.88, 1.86, C["panel"], C[accent])
        b.text(x + 0.20, 3.58, 0.46, 0.36, num, 15, C[accent], True, mono=True)
        b.text(x + 0.78, 3.60, 2.88, 0.28, title, 10.5, C[accent], True, mono=True)
        b.text(x + 0.20, 4.12, 3.48, 0.86, body, 10.5, C["text"])
    b.rect(0.60, 5.56, 12.18, 0.70, C["panel2"], C["cyan"])
    b.text(0.82, 5.56, 8.20, 0.70, "NEXT GATE  /  Signed pilot scope → verified matrix → observed workflow → governance review", 11, C["white"], True, valign="middle")
    b.text(9.10, 5.68, 3.42, 0.40, "PARTNER + PERMISSIONS REQUIRED", 9, C["amber"], True, align="right", valign="middle", mono=True)
    b.button(0.60, 6.48, 2.20, 0.40, "LIVE DEMO", LIVE, "emerald", 9)
    b.button(2.98, 6.48, 2.20, 0.40, "SOURCE REPO", REPO, "cyan", 9)
    b.text(5.48, 6.48, 7.30, 0.40, "No mortality-reduction claim  •  No first-in-world claim  •  No ₹0 claim  •  No 108-integration claim", 9, C["muted"], align="right", valign="middle")
    b.finish_slide("""
TALK TRACK — 30-SECOND IMPACT/NEXT / PART 2 (15 seconds; slides 9–10 total 30 seconds)
“Our ask is specific: a pilot 108 control room or PWD–NHAI division, medical-director script sign-off, and a named capability-verification workflow. The repository owner built the PoC; clinical, 108 and legal reviewers are not yet named. Move from signed scope to verified matrix and governed pilot.”

Q&A DEFENSE
• What is the immediate next step? Confirm a pilot partner and owner; name clinical, 108 and legal reviewers and a partner contact; agree corridor scope and permissions.
• What must the medical director approve? Intake and escalation scripts, classifier language, Golden Hour policy and qualified local-language translations.
• What would count as pilot evidence? Directly verified capabilities, observed dispatcher workflow, travel-source review, override reasons, audit verification and documented limitations—not simulated outcomes alone.
• Closing boundary: decision-support prototype; simulated benchmark; pilot partner confirmation required; not a diagnosis. No proven mortality reduction, first-in-world, ₹0 or 108-integration claim.
""")


def build() -> None:
    prepare_assets()
    b = DeckBuilder()
    for fn in (slide01, slide02, slide03, slide04, slide05, slide06, slide07, slide08, slide09, slide10):
        fn(b)
    b.save()
    rendered = ASSETS / "rendered"
    rendered.mkdir(parents=True, exist_ok=True)
    document = pymupdf.open(PDF_OUT)
    page_count = len(document)
    assert page_count == 10
    for index, page in enumerate(document, 1):
        page.get_pixmap(matrix=pymupdf.Matrix(1.5, 1.5), alpha=False).save(rendered / f"slide-{index:02d}.png")
    document.close()
    print(f"Rendered {page_count} final PDF pages to {rendered}")
    print(f"Wrote {PPTX_OUT} ({PPTX_OUT.stat().st_size:,} bytes)")
    print(f"Wrote {PDF_OUT} ({PDF_OUT.stat().st_size:,} bytes)")
    print(f"Hyperlink placements: {len(b.links)}; unique targets: {len(set(x['url'] for x in b.links))}")
    print(f"Layout warnings: {len(b.warnings)}")
    for warning in b.warnings:
        print("WARNING", warning)


if __name__ == "__main__":
    build()
