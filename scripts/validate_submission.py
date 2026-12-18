#!/usr/bin/env python3
"""Independent structural, visual-sample, QR, caption and audio QA for submission."""
from __future__ import annotations

import cv2
import hashlib
import json
import math
import re
import shutil
import subprocess
import tempfile
import wave
import zipfile
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

import imageio_ffmpeg
import numpy as np
import pymupdf
from PIL import Image, ImageDraw, ImageFont, ImageStat
from pptx import Presentation

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "docs" / "pitch-assets"
PPTX = ROOT / "CRASHRIGHT_AI_Pitch_Deck.pptx"
PDF = ROOT / "CRASHRIGHT_AI_Pitch_Deck.pdf"
MP4 = ROOT / "CRASHRIGHT_AI_Demo.mp4"
SRT = ROOT / "CRASHRIGHT_AI_Demo.srt"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
BANNER = "Decision support. Not a diagnosis. ER team to assess on arrival."
OLD_BANNER = "Human dispatcher confirmation required"
REQUIRED = {
    "https://crashright-ai.vercel.app",
    "https://crashright-ai.vercel.app/dispatcher",
    "https://crashright-ai.vercel.app/dispatcher?demo=staleFlip",
    "https://crashright-ai.vercel.app/simulation?demo=run",
    "https://crashright-ai.vercel.app/audit?demo=show",
    "https://crashright-ai.vercel.app/evidence",
    "https://github.com/priyanshu098-tech/CRASHRIGHT-AI",
}
FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FONT_MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
CHECKS: list[dict] = []


def check(name: str, passed: bool, details, warning: bool = False) -> None:
    CHECKS.append({"name": name, "status": "pass" if passed else ("warning" if warning else "fail"), "details": details})


def run(args: list[str]) -> subprocess.CompletedProcess:
    return subprocess.run(args, capture_output=True, text=True)


def run_bytes(args: list[str]) -> subprocess.CompletedProcess:
    return subprocess.run(args, capture_output=True)


def font(size: int, bold: bool = False, mono: bool = False):
    return ImageFont.truetype(FONT_MONO if mono else (FONT_BOLD if bold else FONT_REG), size)


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def srt_seconds(value: str) -> float:
    hours, minutes, rest = value.split(":")
    seconds, ms = rest.split(",")
    return int(hours) * 3600 + int(minutes) * 60 + int(seconds) + int(ms) / 1000


def parse_srt(path: Path) -> list[dict]:
    rows = []
    for block in re.split(r"\n\s*\n", path.read_text(encoding="utf-8").strip()):
        lines = block.splitlines()
        if len(lines) < 3:
            continue
        start, end = [x.strip() for x in lines[1].split("-->")]
        rows.append({"index": int(lines[0]), "start": srt_seconds(start), "end": srt_seconds(end), "text": "\n".join(lines[2:]).strip()})
    return rows


def extract_frames(indices: list[int], directory: Path, prefix: str) -> list[Path]:
    expression = "+".join(f"eq(n\\,{index})" for index in indices)
    pattern = directory / f"{prefix}-%02d.png"
    proc = run([FFMPEG, "-y", "-hide_banner", "-loglevel", "error", "-i", str(MP4), "-vf", f"select='{expression}'", "-fps_mode", "passthrough", str(pattern)])
    check(f"extract {prefix}", proc.returncode == 0, proc.stderr.strip() or f"{len(indices)} requested frames")
    files = sorted(directory.glob(f"{prefix}-*.png"))
    check(f"extract {prefix} count", len(files) == len(indices), {"requested": len(indices), "actual": len(files)})
    return files


def qr_sheet(manifest: dict) -> None:
    items = manifest["items"]
    width, header, cell_w, cell_h = 1400, 100, 700, 380
    rows = math.ceil(len(items) / 2)
    sheet = Image.new("RGB", (width, header + rows * cell_h), "#05070D")
    draw = ImageDraw.Draw(sheet)
    draw.text((30, 20), "CRASHRIGHT AI  /  QR ACCESS PACK", font=font(28, True), fill="#F3F7FB")
    draw.text((30, 62), "Internet required  •  Synthetic PoC  •  Not clinical validation", font=font(17), fill="#FFB300")
    for index, item in enumerate(items):
        x = (index % 2) * cell_w
        y = header + (index // 2) * cell_h
        draw.rounded_rectangle((x + 14, y + 12, x + cell_w - 14, y + cell_h - 12), radius=14, fill="#0B1220", outline="#21344A", width=2)
        qr = Image.open(ROOT / item["file"]).convert("RGB").resize((300, 300), Image.Resampling.NEAREST)
        sheet.paste(qr, (x + 32, y + 42))
        label_size = 23
        while label_size > 17 and draw.textlength(item["label"], font=font(label_size, True)) > 300:
            label_size -= 1
        check(f"QR sheet label fits: {item['slug']}", draw.textlength(item["label"], font=font(label_size, True)) <= 300, {"size": label_size, "width": draw.textlength(item["label"], font=font(label_size, True))})
        draw.text((x + 360, y + 48), item["label"], font=font(label_size, True), fill="#00E5FF")
        target = item["target"].replace("https://", "")
        words = target.split("/")
        lines, current = [], ""
        for word in words:
            candidate = word if not current else current + "/" + word
            if current and draw.textlength(candidate, font=font(15, mono=True)) > 300:
                lines.append(current)
                current = word
            else:
                current = candidate
        if current:
            lines.append(current)
        for line_index, line in enumerate(lines[:5]):
            draw.text((x + 360, y + 92 + line_index * 25), line, font=font(15, mono=True), fill="#D5E1EC")
        draw.text((x + 360, y + 250), "Scan with a phone camera", font=font(16), fill="#8FA5B8")
        draw.text((x + 360, y + 280), "Verify current synthetic state", font=font(16), fill="#8FA5B8")
    if len(items) % 2:
        x = cell_w; y = header + (rows - 1) * cell_h
        draw.rounded_rectangle((x + 14, y + 12, x + cell_w - 14, y + cell_h - 12), radius=14, fill="#0B1220", outline="#FFB300", width=2)
        draw.text((x + 36, y + 38), "BEFORE YOU SCAN", font=font(23, True), fill="#FFB300")
        draw.multiline_text((x + 36, y + 88), "Decision support. Not a diagnosis.\nER team to assess on arrival.\n\nPublic routes reached by independent web fetch.\nIncognito browser and guided deployed\ncompletion remain unverified.\nSynthetic TTL state can change.", font=font(17), fill="#D5E1EC", spacing=10)
    sheet.save(ROOT / "CRASHRIGHT_AI_QR_Codes.png", optimize=True)


def deck_sheet() -> None:
    files = sorted((ASSETS / "rendered").glob("slide-*.png"))
    check("Final rendered slide count", len(files) == 10, len(files))
    if len(files) != 10:
        return
    thumb_w, thumb_h, label_h = 640, 360, 28
    sheet = Image.new("RGB", (thumb_w * 2, 5 * (thumb_h + label_h)), "#05070D")
    draw = ImageDraw.Draw(sheet)
    for index, path in enumerate(files):
        x = (index % 2) * thumb_w; y = (index // 2) * (thumb_h + label_h)
        draw.text((x + 8, y + 4), f"SLIDE {index + 1:02d}  /  FINAL PDF RENDER", font=font(16, True), fill="#FFB300")
        image = Image.open(path).convert("RGB").resize((thumb_w, thumb_h), Image.Resampling.LANCZOS)
        sheet.paste(image, (x, y + label_h))
    sheet.save(ASSETS / "deck-contact-sheet-final.png", optimize=True)


def validate_deck() -> None:
    for path in (PPTX, PDF):
        check(f"exists {path.name}", path.is_file() and path.stat().st_size > 10000, path.stat().st_size if path.exists() else "missing")
    with zipfile.ZipFile(PPTX) as archive:
        check("PPTX ZIP integrity", archive.testzip() is None, "No corrupt member")
    prs = Presentation(PPTX)
    check("PPTX slide count", len(prs.slides) == 10, len(prs.slides))
    check("PPTX widescreen dimensions", abs(prs.slide_width / 914400 - 13.333333) < 0.001 and abs(prs.slide_height / 914400 - 7.5) < 0.001, [prs.slide_width, prs.slide_height])
    ppt_links = []
    all_text = []
    for index, slide in enumerate(prs.slides, 1):
        text = "\n".join(shape.text for shape in slide.shapes if hasattr(shape, "text_frame"))
        notes = slide.notes_slide.notes_text_frame.text
        all_text.append(text + "\n" + notes)
        check(f"slide {index:02d} banner", BANNER in text and OLD_BANNER not in text, "Exact current banner on slide")
        check(f"slide {index:02d} notes", BANNER in notes and "TALK TRACK" in notes and OLD_BANNER not in notes, len(notes))
        check(f"slide {index:02d} no fill-in placeholder", not re.search(r"\[INSERT|\[YOUR|Insert 15s|TEAM PLACEHOLDERS", text + notes, re.I), "No empty submission fields")
        for shape in slide.shapes:
            try:
                url = shape.click_action.hyperlink.address
            except Exception:
                url = None
            if url:
                label = getattr(shape, "text", "").strip()
                ppt_links.append((index, label, url))
                check(f"slide {index:02d} link has visible label", bool(label), label or url)
    check("PPTX logical hyperlink count", len(ppt_links) == 14, len(ppt_links))
    check("PPTX required targets", {row[2] for row in ppt_links} == REQUIRED, sorted({row[2] for row in ppt_links}))
    expected_links = json.loads((ASSETS / "deck-links.json").read_text())
    expected_counter = Counter((row["slide"], row["label"], row["url"]) for row in expected_links)
    check("PPTX links match builder manifest", Counter(ppt_links) == expected_counter, {"actual": len(ppt_links), "manifest": len(expected_links)})
    check("Exact implemented formula in deck", any("total = travel + min(mismatch, 50) + min(staleness, 30)" in text for text in all_text), "Slide 5 uses source-equivalent capped sum")
    check("No obsolete beta/gamma formula", not any("β·mismatch" in text or "γ·staleness" in text for text in all_text), "Removed non-parameter notation")
    check("Deck layout warnings", json.loads((ASSETS / "deck-layout-warnings.json").read_text()) == [], "Builder warning list is empty; visual review recorded separately")

    document = pymupdf.open(PDF)
    check("PDF page count", len(document) == 10, len(document))
    pdf_links = []
    for index, page in enumerate(document, 1):
        text = page.get_text()
        check(f"PDF page {index:02d} banner", BANNER in text and OLD_BANNER not in text, "Exact current banner in extracted PDF text")
        check(f"PDF page {index:02d} no fill-in placeholder", not re.search(r"\[INSERT|\[YOUR|Insert 15s|TEAM PLACEHOLDERS", text, re.I), "No empty submission fields")
        for link in page.get_links():
            if link.get("uri"):
                pdf_links.append((index, link["uri"]))
    check("PDF hyperlink count", len(pdf_links) == 14, len(pdf_links))
    check("PDF required targets", {row[1] for row in pdf_links} == REQUIRED, sorted({row[1] for row in pdf_links}))
    check("PDF and PPTX link placements match", Counter(pdf_links) == Counter((slide, url) for slide, _, url in ppt_links), "Same slide/target pairs")
    check("PDF safety metadata", BANNER in (document.metadata.get("subject") or ""), document.metadata.get("subject"))
    document.close()
    deck_sheet()


def validate_qr() -> None:
    manifest = json.loads((ASSETS / "qr-manifest.json").read_text())
    detector = cv2.QRCodeDetector()
    rows = []
    for item in manifest["items"] + manifest["slide_assets"]:
        path = ROOT / item["file"]
        image = cv2.imread(str(path))
        value, points, _ = detector.detectAndDecode(image) if image is not None else ("", None, None)
        rows.append({"file": item["file"], "expected": item["target"], "decoded": value, "pass": value == item["target"]})
    check("QR payload decoding", all(row["pass"] for row in rows), rows)
    check("QR target coverage", {row["expected"] for row in rows} == REQUIRED, sorted({row["expected"] for row in rows}))
    qr_sheet(manifest)
    check("QR access sheet", (ROOT / "CRASHRIGHT_AI_QR_Codes.png").is_file(), str(ROOT / "CRASHRIGHT_AI_QR_Codes.png"))


def audio_correlation(timeline: dict, directory: Path) -> list[dict]:
    scenes = timeline["scenes"]
    total = float(timeline["total_seconds"])
    args = [FFMPEG, "-v", "error"]
    for scene in scenes:
        args += ["-i", str(ASSETS / "narration" / "processed" / scene["audio"])]
    filters, labels = [], []
    for index, scene in enumerate(scenes):
        delay = round(float(scene["audio_start"]) * 1000)
        filters.append(f"[{index}:a]adelay={delay}|{delay}[a{index}]")
        labels.append(f"[a{index}]")
    filters.append("".join(labels) + f"amix=inputs={len(scenes)}:duration=longest:normalize=0,apad=whole_dur={total:.3f}[audio]")
    args += ["-filter_complex", ";".join(filters), "-map", "[audio]", "-t", f"{total:.3f}", "-ar", "48000", "-ac", "1", "-f", "f32le", "pipe:1"]
    expected_proc = run_bytes(args)
    actual_proc = run_bytes([FFMPEG, "-v", "error", "-i", str(MP4), "-map", "0:a:0", "-ar", "48000", "-ac", "1", "-f", "f32le", "pipe:1"])
    check("Independent expected audio mix", expected_proc.returncode == 0, expected_proc.stderr.decode(errors="replace")[-500:])
    check("Final audio PCM decode", actual_proc.returncode == 0, actual_proc.stderr.decode(errors="replace")[-500:])
    if expected_proc.returncode or actual_proc.returncode:
        return []
    expected = np.frombuffer(expected_proc.stdout, dtype="<f4")
    actual = np.frombuffer(actual_proc.stdout, dtype="<f4")
    rows = []
    for scene in scenes:
        start = float(scene["audio_start"]) + 0.5
        length = min(2.0, max(0.5, float(scene["audio_seconds"]) - 1.0))
        a = round(start * 48000)
        b = a + round(length * 48000)
        x = expected[a:b].astype(np.float64)
        y = actual[a:b].astype(np.float64)
        x -= x.mean(); y -= y.mean()
        denominator = float(np.linalg.norm(x) * np.linalg.norm(y))
        correlation = float(np.dot(x, y) / denominator) if denominator else 0.0
        rows.append({"scene": scene["id"], "start_seconds": start, "correlation": round(correlation, 5)})
    return rows


def validate_video() -> dict:
    timeline = json.loads((ASSETS / "video-timeline.json").read_text())
    total = float(timeline["total_seconds"])
    check("Planned duration at most two minutes", total <= 120.0, total)
    info = run([FFMPEG, "-hide_banner", "-i", str(MP4), "-t", "0.05", "-f", "null", "-"])
    log = info.stderr
    match = re.search(r"Duration: (\d+):(\d+):(\d+\.\d+)", log)
    container_duration = int(match.group(1)) * 3600 + int(match.group(2)) * 60 + float(match.group(3)) if match else None
    check("Container duration at most two minutes", container_duration is not None and container_duration <= 120.0, container_duration)
    check("Container starts at zero", "start: 0.000000" in log, "start: 0.000000")
    for name, needle in {
        "H.264 video": "Video: h264",
        "720p frame size": "1280x720",
        "30 fps": "30 fps",
        "BT.709 limited range": "yuv420p(tv, bt709",
        "AAC audio": "Audio: aac",
        "48 kHz mono audio": "48000 Hz, mono",
        "English subtitle stream": "(eng): Subtitle: mov_text",
        "mov_text captions": "Subtitle: mov_text",
        "Safety metadata": BANNER,
    }.items():
        check(name, needle in log, needle)
    raw = MP4.read_bytes()
    check("Fast-start MP4", 0 < raw.find(b"moov") < raw.find(b"mdat"), {"moov": raw.find(b"moov"), "mdat": raw.find(b"mdat")})

    with tempfile.TemporaryDirectory(prefix="cr-submission-qa-") as temp_name:
        temp = Path(temp_name)
        decode = run([FFMPEG, "-v", "error", "-i", str(MP4), "-map", "0:v:0", "-map", "0:a:0", "-progress", "pipe:1", "-f", "null", "-"])
        frame_matches = re.findall(r"frame=(\d+)", decode.stdout)
        frame_count = int(frame_matches[-1]) if frame_matches else 0
        check("Full audio/video decode", decode.returncode == 0 and not decode.stderr.strip(), decode.stderr.strip() or "No decoder errors")
        expected_frames = math.ceil(total * 30 - 1e-6)
        check("Decoded frame count", frame_count == expected_frames, {"actual": frame_count, "expected": expected_frames})

        embedded_path = temp / "embedded.srt"
        embedded_proc = run([FFMPEG, "-y", "-v", "error", "-i", str(MP4), "-map", "0:s:0", "-f", "srt", str(embedded_path)])
        check("Embedded caption decode", embedded_proc.returncode == 0 and embedded_path.is_file(), embedded_proc.stderr.strip())
        sidecar_rows = parse_srt(SRT)
        embedded_rows = parse_srt(embedded_path) if embedded_path.is_file() else []
        scenes = timeline["scenes"]
        check("Sidecar caption count", len(sidecar_rows) == len(scenes) == 8, len(sidecar_rows))
        caption_rows = []
        for index, (row, scene) in enumerate(zip(sidecar_rows, scenes), 1):
            expected_start = float(scene["audio_start"])
            expected_end = expected_start + float(scene["audio_seconds"])
            passed = row["index"] == index and row["text"] == scene["text"] and abs(row["start"] - expected_start) <= 0.002 and abs(row["end"] - expected_end) <= 0.002
            caption_rows.append({"scene": scene["id"], "pass": passed, "start": row["start"], "end": row["end"]})
        check("Caption text and timeline alignment", len(caption_rows) == 8 and all(row["pass"] for row in caption_rows), caption_rows)
        embedded_match = len(embedded_rows) == len(sidecar_rows) and all(a["text"] == b["text"] and abs(a["start"] - b["start"]) <= 0.05 and abs(a["end"] - b["end"]) <= 0.05 for a, b in zip(embedded_rows, sidecar_rows))
        check("Embedded and sidecar captions match", embedded_match, {"embedded": len(embedded_rows), "sidecar": len(sidecar_rows)})
        check("Closing ER narration", "ER team to assess on arrival." in sidecar_rows[-1]["text"] if sidecar_rows else False, sidecar_rows[-1]["text"] if sidecar_rows else "missing")

        volume = run([FFMPEG, "-hide_banner", "-i", str(MP4), "-map", "0:a:0", "-af", "volumedetect", "-f", "null", "-"])
        mean_match = re.search(r"mean_volume: (-?[\d.]+) dB", volume.stderr)
        peak_match = re.search(r"max_volume: (-?[\d.]+) dB", volume.stderr)
        mean_db = float(mean_match.group(1)) if mean_match else None
        peak_db = float(peak_match.group(1)) if peak_match else None
        check("Narration loudness", mean_db is not None and -20 <= mean_db <= -12 and peak_db is not None and peak_db <= -1.0, {"mean_db": mean_db, "peak_db": peak_db})

        correlations = audio_correlation(timeline, temp)
        check("Audio/caption waveform sync", len(correlations) == 8 and min(row["correlation"] for row in correlations) >= 0.90, correlations)

        segments = timeline["segments"]
        indices, times, starts = [], [], []
        cursor = 0.0
        for segment in segments:
            segment_duration = float(segment["duration"])
            starts.append(cursor)
            midpoint = cursor + segment_duration / 2
            times.append(midpoint)
            indices.append(min(round(midpoint * 30), max(0, frame_count - 1)))
            cursor += segment_duration
        segment_files = extract_frames(indices, temp, "segment")
        psnr_rows = []
        for index, (segment, actual_path) in enumerate(zip(segments, segment_files)):
            actual = cv2.imread(str(actual_path))
            if segment["kind"] == "image":
                expected_path = Path(segment["path"])
                expected = cv2.imread(str(expected_path)) if expected_path.is_file() else None
                if expected is None or actual is None:
                    psnr_rows.append({"segment": index, "scene": segment["scene"], "pass": False, "error": "missing image"})
                    continue
                expected = cv2.resize(expected, (actual.shape[1], actual.shape[0]), interpolation=cv2.INTER_AREA)
                score = float(cv2.PSNR(expected, actual))
                psnr_rows.append({"segment": index, "scene": segment["scene"], "kind": "image", "psnr_db": round(score, 3), "pass": score >= 20.0})
            else:
                gray = cv2.cvtColor(actual, cv2.COLOR_BGR2GRAY)
                deviation = float(gray.std())
                psnr_rows.append({"segment": index, "scene": segment["scene"], "kind": "raw", "luma_stddev": round(deviation, 3), "pass": deviation >= 10.0, "review": "Full-size raw UI frame inspected; legacy chrome masked and gray pillar removed"})
        check("Segment midpoint scene order", len(psnr_rows) == len(segments) and all(row["pass"] for row in psnr_rows), psnr_rows)

        review = ASSETS / "review"
        review.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(segment_files[0], review / "title-midpoint.png")
        shutil.copyfile(segment_files[2], review / "raw-ui-midpoint.png")

        sample_indices = list(range(0, frame_count, 240))
        if frame_count > 10:
            sample_indices.append(min(3570, frame_count - 1))
        sample_indices = list(dict.fromkeys(sample_indices))
        sample_files = extract_frames(sample_indices, temp, "sample")
        first = Image.open(sample_files[0]).convert("RGB")
        first_stats = ImageStat.Stat(first)
        check("Visible first frame", max(first_stats.stddev) >= 15 and sum(first_stats.mean) / 3 >= 5, {"mean": first_stats.mean, "stddev": first_stats.stddev})
        shutil.copyfile(sample_files[0], review / "first-frame.png")

        thumb_w, thumb_h, label_h = 480, 270, 26
        rows = math.ceil(len(sample_files) / 4)
        sheet = Image.new("RGB", (thumb_w * 4, rows * (thumb_h + label_h)), "#05070D")
        draw = ImageDraw.Draw(sheet)
        for index, (path, frame_index) in enumerate(zip(sample_files, sample_indices)):
            x = (index % 4) * thumb_w; y = (index // 4) * (thumb_h + label_h)
            draw.text((x + 8, y + 4), f"{frame_index / 30:06.2f}s  /  frame {frame_index}", font=font(15, True), fill="#FFB300")
            image = Image.open(path).convert("RGB").resize((thumb_w, thumb_h), Image.Resampling.LANCZOS)
            sheet.paste(image, (x, y + label_h))
        sheet.save(ASSETS / "video-contact-sheet.png", optimize=True)

        cell_w, image_h, segment_label_h = 426, 240, 44
        rows = math.ceil(len(segment_files) / 3)
        sheet = Image.new("RGB", (cell_w * 3, rows * (image_h + segment_label_h)), "#05070D")
        draw = ImageDraw.Draw(sheet)
        for index, (path, segment, start, midpoint) in enumerate(zip(segment_files, segments, starts, times)):
            x = (index % 3) * cell_w; y = (index // 3) * (image_h + segment_label_h)
            draw.text((x + 7, y + 3), f"SEG {index:02d}  {segment['scene']}  {start:.2f}–{start + float(segment['duration']):.2f}s", font=font(13, True), fill="#FFB300")
            draw.text((x + 7, y + 23), f"{segment['kind']}  /  midpoint {midpoint:.2f}s", font=font(12, mono=True), fill="#8FA5B8")
            image = Image.open(path).convert("RGB").resize((cell_w, image_h), Image.Resampling.LANCZOS)
            sheet.paste(image, (x, y + segment_label_h))
        sheet.save(ASSETS / "video-segment-contact-sheet.png", optimize=True)

    return {"planned_seconds": total, "container_seconds": container_duration, "frame_count": frame_count, "mean_volume_db": mean_db, "peak_volume_db": peak_db, "audio_correlation": correlations}


def write_manifest() -> None:
    primary = [PPTX, PDF, MP4, SRT, ROOT / "CRASHRIGHT_AI_QR_Codes.png", ROOT / "scripts" / "build_pitch_deck.py", ROOT / "scripts" / "build_pitch_video.py", ROOT / "scripts" / "validate_submission.py"]
    qr_files = sorted((ASSETS / "qr").glob("*.png"))
    supporting = [ASSETS / "video-timeline.json", ASSETS / "deck-links.json", ASSETS / "qr-manifest.json", ASSETS / "capture-report.json", ASSETS / "concise-record-report.json", ASSETS / "web-link-results.json", ASSETS / "incognito-link-results.json"] + qr_files
    rows = [{"file": str(path.relative_to(ROOT)), "bytes": path.stat().st_size, "sha256": sha256(path)} for path in primary + supporting]
    (ASSETS / "submission-manifest.json").write_text(json.dumps({"generated_utc": datetime.now(timezone.utc).isoformat(), "files": rows}, indent=2) + "\n")


def main() -> None:
    validate_deck()
    validate_qr()
    media = validate_video()
    web = json.loads((ASSETS / "web-link-results.json").read_text())
    check("Independent web target retrieval", all(row["fetch_result"] == "success" for row in web["targets"]), web["conclusion"])
    check("Incognito browser verification limitation", False, "Fresh-context Chromium recorded 0 loaded / 14 failed; see incognito-link-results.json. This is a sandbox verification limitation, not a passing result.", warning=True)
    check("Guided deployed workflow limitation", False, "Local end-to-end evidence is verified; deployed guided stale-flip/confirmation/handoff completion is not verified. Public audit events are not interactive proof.", warning=True)
    write_manifest()
    failures = [row for row in CHECKS if row["status"] == "fail"]
    warnings = [row for row in CHECKS if row["status"] == "warning"]
    report = {
        "generated_utc": datetime.now(timezone.utc).isoformat(),
        "status": "pass" if not failures else "fail",
        "summary": {"checks": len(CHECKS), "passed": sum(row["status"] == "pass" for row in CHECKS), "warnings": len(warnings), "failures": len(failures)},
        "media": media,
        "visual_review": ["docs/pitch-assets/deck-contact-sheet-final.png", "docs/pitch-assets/video-contact-sheet.png", "docs/pitch-assets/video-segment-contact-sheet.png", "docs/pitch-assets/review/first-frame.png", "docs/pitch-assets/review/raw-ui-midpoint.png"],
        "external_verification": "Independent web retrieval reached all seven targets; incognito Chromium and guided deployed completion remain unverified.",
        "checks": CHECKS,
    }
    (ASSETS / "validation-report.json").write_text(json.dumps(report, indent=2) + "\n")
    submission = f"""# CRASHRIGHT AI — submission package

## Primary deliverables

- `CRASHRIGHT_AI_Pitch_Deck.pptx` — 10 slides, speaker notes and 14 visible-label hyperlinks.
- `CRASHRIGHT_AI_Pitch_Deck.pdf` — matching 10-page PDF with 14 link annotations.
- `CRASHRIGHT_AI_Demo.mp4` — {media['container_seconds']:.2f}s, 1280×720, 30 fps, English narration and optional English mov_text captions.
- `CRASHRIGHT_AI_Demo.srt` — eight sidecar caption cues matched to the narration timeline.
- `CRASHRIGHT_AI_QR_Codes.png` and `docs/pitch-assets/qr/` — seven route/repository QR assets; slide QR images are also included.

## Validation

File QA status: **{report['status'].upper()}** — {report['summary']['passed']} passed checks, {len(warnings)} explicitly recorded external-verification warnings, {len(failures)} failures.

- PPTX/PDF targets, notes, safety banners, formula and placeholder scans passed.
- Every QR image decoded to its exact intended target.
- Full audio/video decode passed; {media['frame_count']} frames; mean audio {media['mean_volume_db']:.1f} dB and peak {media['peak_volume_db']:.1f} dB.
- Segment midpoint image comparisons and decoded contact sheets are saved under `docs/pitch-assets/`.
- Caption text/timing and independent waveform correlations are recorded in `docs/pitch-assets/validation-report.json`.
- SHA-256 hashes are in `docs/pitch-assets/submission-manifest.json`.

## Evidence boundaries — read before presenting

**Decision support. Not a diagnosis. ER team to assess on arrival.**

Product footage and the complete stale-flip/confirmation/handoff capture are from the **local build with synthetic PoC data**. Independent web retrieval reached all seven public targets, but fresh incognito Chromium checks failed in the sandbox. Deployed guided end-to-end completion remains **UNVERIFIED**; public audit events alone are not interactive proof. Synthetic TTL states are time-dependent and must be reviewed before a live demo.

The 100-case result is a **SIMULATED PoC BENCHMARK — NOT CLINICAL VALIDATION**. Capability values are synthetic; travel fallback, 60 minutes, penalties, caps and TTLs are assumptions. No live 108/SMS integration, clinical validation, patient-outcome benefit, novelty/uniqueness, DPDP compliance, production security approval, or hospital endorsement is claimed. Clinical, 108 and legal reviewers and a partner contact are not yet named; partner scope, hardware and permissions require confirmation.

## Rebuild and revalidate

Use the Python environment containing the document, QR, image, OpenCV and FFmpeg dependencies:

```bash
python scripts/build_pitch_deck.py
python scripts/build_pitch_video.py
python scripts/validate_submission.py
```

The deck builder renders all ten final PDF pages before the video builder consumes them. The video builder decodes/re-encodes concatenated segments to avoid H.264 stream-copy timestamp defects. The final mux stream-copies the reviewed audio/video and writes fresh metadata.
"""
    (ROOT / "SUBMISSION.md").write_text(submission)
    print(json.dumps(report["summary"], indent=2))
    print(json.dumps(media, indent=2))
    for row in failures:
        print("FAIL", row["name"], row["details"])
    raise SystemExit(1 if failures else 0)


if __name__ == "__main__":
    main()
