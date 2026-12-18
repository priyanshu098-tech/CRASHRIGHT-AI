#!/usr/bin/env python3
"""Assemble the <=2 minute CRASHRIGHT AI narrated demonstration.

Uses measured narration durations, real local Playwright captures, a short real
local UI recording, and the deck's rendered frames. Deployed browser capture was
blocked in the sandbox; the opening frame and metadata disclose that boundary.

Temporary dependency: imageio-ffmpeg (FFmpeg binary), Pillow.
"""
from __future__ import annotations

import json
import os
import subprocess
from pathlib import Path

import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "docs" / "pitch-assets"
RENDERED = ASSETS / "rendered"
CAPTURES = ASSETS / "captures"
NARRATION_ROOT = Path(os.environ.get("CRASHRIGHT_NARRATION_ROOT", str(ASSETS / "narration")))
NARRATION = NARRATION_ROOT / "processed"
WORK = Path(os.environ.get("CRASHRIGHT_VIDEO_WORK", str(ASSETS / "video-work")))
WORK.mkdir(parents=True, exist_ok=True)
OUT = Path(os.environ.get("CRASHRIGHT_VIDEO_OUT", str(ROOT / "CRASHRIGHT_AI_Demo.mp4")))
SRT_OUT = Path(os.environ.get("CRASHRIGHT_SRT_OUT", str(ROOT / "CRASHRIGHT_AI_Demo.srt")))
TIMELINE_OUT = Path(os.environ.get("CRASHRIGHT_TIMELINE_OUT", str(ASSETS / "video-timeline.json")))
VIDEO_TITLE = os.environ.get("CRASHRIGHT_VIDEO_TITLE", "CRASHRIGHT AI - Local Product Demonstration")
NARRATION_DESCRIPTION = os.environ.get("CRASHRIGHT_NARRATION_DESCRIPTION", "English TTS; leading/trailing silence trimmed; 1.12x tempo; loudness normalized; optional mov_text captions")
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
FONT_REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
BANNER = "Decision support. Not a diagnosis. ER team to assess on arrival."
DISCLOSURE = "PRODUCT FOOTAGE: LOCAL BUILD  •  DEPLOYED BROWSER CAPTURE BLOCKED IN SANDBOX"

SCENES = [
    {"id": "01-title", "audio": "01-title.wav", "text": "CRASHRIGHT AI is a decision-support prototype for NH-sixteen secondary transfers. It ranks hospitals by travel, capability mismatch, and stale-record penalty. A human dispatcher always makes the final decision."},
    {"id": "02-problem", "audio": "02-problem.wav", "text": "The trap: nearest does not mean capable. Across Bhubaneswar, Cuttack, Khordha, and Tangi, the destination must be decided before departure, avoiding an unplanned secondary transfer."},
    {"id": "03-intake", "audio": "03-intake.wav", "text": "Web three-tap, numeric SMS simulation, and operator intake preserve unknowns. The classifier proposes needs and missing evidence, not a diagnosis. Overrides need reasons; handoff and audit avoid patient identity fields."},
    {"id": "04-stale", "audio": "04-stale.wav", "text": "In this local product build, AIIMS Bhubaneswar ranks first. When synthetic CT expires, KIMS Bhubaneswar ranks first. The dispatcher confirms, creating a handoff and hash-chained audit events."},
    {"id": "05-model", "audio": "05-model.wav", "text": "Cost is travel plus mismatch plus staleness. Sixty minutes is an assumption. The unstable-input flag prefers fresh Trauma Bay and Blood Bank, not proof of clinical readiness. Every TTL needs an owner."},
    {"id": "06-simulation", "audio": "06-simulation.wav", "text": "Seed one-oh-eight, one hundred simulated cases: ninety-eight point two one percent mismatch avoidance, twelve point eight two minutes additional average travel, and zero assumed Golden Hour violations. This is not clinical validation."},
    {"id": "07-adoption", "audio": "07-adoption.wav", "text": "Thirty tests pass. Pilot with a 108 control room, State EMS, and district partners on an existing laptop. Costs are assumptions; permissions are required, and staff, travel, and legal work remain unpriced."},
    {"id": "08-ask", "audio": "08-ask.wav", "text": "Our ask: a pilot control room or PWD-NHAI division, medical-director sign-off, and capability verification. Replicate by corridor and review local language before considering HMIS integration. Decision support, not a diagnosis. ER team to assess on arrival."},
]


def run(args: list[str]) -> None:
    subprocess.run(args, check=True)


def font(size: int, bold: bool = False, mono: bool = False):
    return ImageFont.truetype(FONT_MONO if mono else (FONT_BOLD if bold else FONT_REG), size)


def centered(draw: ImageDraw.ImageDraw, y: int, text: str, fnt, fill: str, width: int = 1280) -> None:
    box = draw.textbbox((0, 0), text, font=fnt)
    draw.text(((width - (box[2] - box[0])) / 2, y), text, font=fnt, fill=fill)


def ui_card(source: Path, target: Path, title: str, kicker: str) -> None:
    im = Image.new("RGB", (1280, 720), "#05070D")
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 1280, 4), fill="#00E5FF")
    d.text((22, 18), title, font=font(25, True), fill="#F3F7FB")
    d.text((22, 56), kicker, font=font(13, False, True), fill="#FFB300")
    right = "REAL LOCAL CAPTURE  /  SYNTHETIC PoC"
    rw = d.textbbox((0, 0), right, font=font(12, False, True))[2]
    d.text((1250 - rw, 24), right, font=font(12, False, True), fill="#8FA5B8")
    box = (20, 92, 1260, 652)
    d.rectangle(box, fill="#080E18", outline="#21344A", width=2)
    src = Image.open(source).convert("RGB")
    inner_size = (1232, 552)
    background = ImageOps.fit(src, inner_size, method=Image.Resampling.LANCZOS)
    background = background.filter(ImageFilter.GaussianBlur(22))
    background = Image.eval(background, lambda value: int(value * 0.24))
    im.paste(background, (24, 96))
    foreground = ImageOps.contain(src, inner_size, method=Image.Resampling.LANCZOS)
    im.paste(foreground, (24 + (1232 - foreground.width) // 2, 96 + (552 - foreground.height) // 2))
    d = ImageDraw.Draw(im)
    d.rectangle((0, 672, 1280, 720), fill="#0B1220")
    centered(d, 685, BANNER, font(16, True), "#FFB300")
    im.save(target, "PNG", optimize=True)


def title_card() -> Path:
    target = WORK / "00-title-disclosed.png"
    src = Image.open(RENDERED / "slide-01.png").convert("RGB").resize((1280, 720), Image.Resampling.LANCZOS)
    d = ImageDraw.Draw(src)
    d.rounded_rectangle((90, 624, 1190, 662), radius=8, fill="#0B1220", outline="#FFB300", width=2)
    centered(d, 633, DISCLOSURE, font(13, True, True), "#FFB300")
    src.save(target, "PNG", optimize=True)
    return target


def srt_time(seconds: float) -> str:
    ms = round(seconds * 1000)
    hours, ms = divmod(ms, 3600000)
    minutes, ms = divmod(ms, 60000)
    secs, ms = divmod(ms, 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{ms:03d}"


def main() -> None:
    duration_rows = json.loads((NARRATION_ROOT / "durations.json").read_text())
    durations = {row["file"]: float(row["seconds"]) for row in duration_rows}
    scene_start = 0.0
    for idx, scene in enumerate(SCENES):
        scene["audio_seconds"] = durations[scene["audio"]]
        scene["start"] = round(scene_start, 3)
        scene["duration"] = round(scene["audio_seconds"] + (0.40 if idx < len(SCENES) - 1 else 0.80), 3)
        scene["audio_start"] = round(scene["start"] + 0.15, 3)
        scene_start += scene["duration"]
    total = round(scene_start, 3)
    assert total <= 120.0, total

    title = title_card()
    cards = {
        "classified": CAPTURES / "00b-classified.png",
        "before": CAPTURES / "01-dispatcher-ranked.png",
        "after": CAPTURES / "02-stale-flip-ranked.png",
        "handoff": CAPTURES / "03-handoff.png",
        "audit": CAPTURES / "04-audit.png",
        "simulation": CAPTURES / "05-simulation.png",
    }
    card_titles = {
        "classified": ("PROBABLE NEEDS  /  STRENGTH + MISSING EVIDENCE", "LOCAL INTAKE 201  •  3 HIGH NEEDS  •  MISSING EVIDENCE: 0 IN THIS PREFILLED RUN"),
        "before": ("BEFORE  /  AIIMS BHUBANESWAR RANKS FIRST", "REAL LOCAL PLAYWRIGHT CAPTURE  •  FALLBACK TRAVEL  •  SYNTHETIC CAPABILITIES"),
        "after": ("AFTER CT EXPIRY  /  KIMS BHUBANESWAR RANKS FIRST", "AIIMS: 0 + 25 + 10 = 35 / BLOCKED  •  KIMS: 8.8 + 0 + 0 = 8.8"),
        "handoff": ("DISPATCHER CONFIRMED  /  PRINTABLE ER HANDOFF", "LOCAL CONFIRMATION 201  •  RANDOM INCIDENT ID  •  NO PATIENT IDENTITY FIELDS"),
        "audit": ("LOCAL HASH-CHAIN AUDIT  /  8 EVENTS VALID", "TAMPER EVIDENCE ≠ TAMPER PREVENTION  •  GLOBAL CHAIN VERIFIED BEFORE FILTERING"),
        "simulation": ("SEED 108  /  100 SYNTHETIC CASES", "SIMULATED PoC BENCHMARK — NOT CLINICAL VALIDATION"),
    }
    card_paths = {}
    for key, source in cards.items():
        target = WORK / f"card-{key}.png"
        ui_card(source, target, *card_titles[key])
        card_paths[key] = target

    by_id = {scene["id"]: scene for scene in SCENES}
    segments = [
        {"scene": "01-title", "kind": "image", "path": title, "duration": by_id["01-title"]["duration"]},
        {"scene": "02-problem", "kind": "image", "path": RENDERED / "slide-02.png", "duration": by_id["02-problem"]["duration"]},
        {"scene": "03-intake", "kind": "raw", "path": ASSETS / "crashright-concise-flow.webm", "duration": 10.0, "start": 2.0, "title": "03 / INTAKE + CLASSIFY"},
        {"scene": "03-intake", "kind": "image", "path": card_paths["classified"], "duration": 3.0},
        {"scene": "03-intake", "kind": "image", "path": RENDERED / "slide-03.png", "duration": round(by_id["03-intake"]["duration"] - 13.0, 3)},
        {"scene": "04-stale", "kind": "image", "path": card_paths["before"], "duration": 3.0},
        {"scene": "04-stale", "kind": "image", "path": card_paths["after"], "duration": 3.2},
        {"scene": "04-stale", "kind": "image", "path": card_paths["handoff"], "duration": 2.6},
        {"scene": "04-stale", "kind": "image", "path": card_paths["audit"], "duration": 2.6},
        {"scene": "04-stale", "kind": "image", "path": RENDERED / "slide-04.png", "duration": round(by_id["04-stale"]["duration"] - 11.4, 3)},
        {"scene": "05-model", "kind": "image", "path": RENDERED / "slide-05.png", "duration": by_id["05-model"]["duration"]},
        {"scene": "06-simulation", "kind": "image", "path": RENDERED / "slide-06.png", "duration": 12.0},
        {"scene": "06-simulation", "kind": "image", "path": card_paths["simulation"], "duration": round(by_id["06-simulation"]["duration"] - 12.0, 3)},
        {"scene": "07-adoption", "kind": "image", "path": RENDERED / "slide-07.png", "duration": 5.5},
        {"scene": "07-adoption", "kind": "image", "path": RENDERED / "slide-08.png", "duration": round(by_id["07-adoption"]["duration"] - 5.5, 3)},
        {"scene": "08-ask", "kind": "image", "path": RENDERED / "slide-10.png", "duration": 10.0},
        {"scene": "08-ask", "kind": "image", "path": RENDERED / "slide-09.png", "duration": round(by_id["08-ask"]["duration"] - 10.0, 3)},
    ]
    for scene in SCENES:
        allocated = round(sum(s["duration"] for s in segments if s["scene"] == scene["id"]), 3)
        assert abs(allocated - scene["duration"]) < 0.002, (scene["id"], allocated, scene["duration"])

    title_text = WORK / "raw-title.txt"
    title_text.write_text("REAL LOCAL UI  /  SYNTHETIC PoC DATA  /  NOT DEPLOYED-BROWSER PROOF")
    banner_text = WORK / "raw-banner.txt"
    banner_text.write_text(BANNER)
    segment_paths = []
    for idx, segment in enumerate(segments):
        out = WORK / f"segment-{idx:02d}.mp4"
        segment_paths.append(out)
        duration = segment["duration"]
        fade_out = max(0, duration - 0.18)
        fade_in = "" if idx == 0 else "fade=t=in:st=0:d=0.18,"
        common = f"{fade_in}fade=t=out:st={fade_out:.3f}:d=0.18,format=yuv420p"
        if segment["kind"] == "image":
            vf = f"scale=1280:720,{common}"
            args = [FFMPEG, "-y", "-hide_banner", "-loglevel", "error", "-loop", "1", "-framerate", "30", "-i", str(segment["path"]), "-t", f"{duration:.3f}", "-vf", vf]
        else:
            vf = (
                # Playwright recorded a 1152×720 page beside a 128px gray
                # pillar. Preserve the whole page; center it on the dark canvas.
                "fps=30,crop=1152:720:0:0,pad=1280:720:64:0:color=0x05070D,"
                # Opaque masks remove legacy capture chrome, including its old
                # safety string; the current mandatory banner remains visible.
                "drawbox=x=0:y=0:w=iw:h=80:color=0x05070D@1.0:t=fill,"
                f"drawtext=fontfile={FONT_BOLD}:textfile={title_text}:x=18:y=14:fontsize=16:fontcolor=0xFFB300,"
                "drawbox=x=0:y=676:w=iw:h=44:color=0x05070D@1.0:t=fill,"
                f"drawtext=fontfile={FONT_BOLD}:textfile={banner_text}:x=(w-text_w)/2:y=688:fontsize=16:fontcolor=0xFFB300,"
                + common
            )
            args = [FFMPEG, "-y", "-hide_banner", "-loglevel", "error", "-i", str(segment["path"]), "-ss", str(segment["start"]), "-t", f"{duration:.3f}", "-vf", vf]
        args += ["-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-r", "30", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(out)]
        run(args)
        print(f"segment {idx:02d} {segment['scene']} {duration:.3f}s")

    # Decode and re-encode the concat. Stream-copy concatenation of H.264
    # segments with B-frames/edit lists produced incorrect scene timestamps.
    silent = WORK / "video-silent.mp4"
    args = [FFMPEG, "-y", "-hide_banner", "-loglevel", "error"]
    for path in segment_paths:
        args += ["-i", str(path)]
    filters = []
    labels = []
    for idx in range(len(segment_paths)):
        filters.append(f"[{idx}:v]scale=1280:720,format=yuv420p,setpts=PTS-STARTPTS[v{idx}]")
        labels.append(f"[v{idx}]")
    filters.append("".join(labels) + f"concat=n={len(segment_paths)}:v=1:a=0,setpts=PTS-STARTPTS,fps=30,tpad=stop_mode=clone:stop_duration=1,scale=1280:720:out_range=tv,format=yuv420p[video]")
    args += ["-filter_complex", ";".join(filters), "-map", "[video]", "-an", "-t", f"{total:.3f}", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-r", "30", "-pix_fmt", "yuv420p", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-video_track_timescale", "15360", "-movflags", "+faststart", str(silent)]
    run(args)

    srt_lines = []
    for idx, scene in enumerate(SCENES, 1):
        srt_lines += [str(idx), f"{srt_time(scene['audio_start'])} --> {srt_time(scene['audio_start'] + scene['audio_seconds'])}", scene["text"], ""]
    SRT_OUT.write_text("\n".join(srt_lines), encoding="utf-8")

    temp = WORK / "video-with-audio.mp4"
    args = [FFMPEG, "-y", "-hide_banner", "-loglevel", "error", "-i", str(silent)]
    for scene in SCENES:
        args += ["-i", str(NARRATION / scene["audio"])]
    filters = []
    labels = []
    for idx, scene in enumerate(SCENES, 1):
        delay = round(scene["audio_start"] * 1000)
        filters.append(f"[{idx}:a]adelay={delay}|{delay}[a{idx}]")
        labels.append(f"[a{idx}]")
    filters.append("".join(labels) + f"amix=inputs={len(SCENES)}:duration=longest:normalize=0,apad=whole_dur={total:.3f}[audio]")
    args += ["-filter_complex", ";".join(filters), "-map", "0:v:0", "-map", "[audio]", "-c:v", "copy", "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "1", "-t", f"{total:.3f}", "-movflags", "+faststart", str(temp)]
    run(args)

    run([FFMPEG, "-y", "-hide_banner", "-loglevel", "error", "-i", str(temp), "-i", str(SRT_OUT), "-map", "0:v:0", "-map", "0:a:0", "-map", "1:0", "-c:v", "copy", "-bsf:v", "h264_metadata=video_full_range_flag=0:colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1", "-c:a", "copy", "-c:s", "mov_text", "-map_metadata", "-1", "-metadata", f"title={VIDEO_TITLE}", "-metadata", "comment=Decision support. Not a diagnosis. ER team to assess on arrival. Synthetic PoC data; local product footage and labelled stills; guided deployed workflow unverified; simulated benchmark not clinical validation.", "-metadata:s:s:0", "language=eng", "-disposition:s:0", "0", "-movflags", "+faststart", str(OUT)])

    timeline = {"total_seconds": total, "scenes": SCENES, "segments": [{k: str(v) if isinstance(v, Path) else v for k, v in s.items()} for s in segments], "disclosure": DISCLOSURE, "narration": NARRATION_DESCRIPTION}
    TIMELINE_OUT.write_text(json.dumps(timeline, indent=2), encoding="utf-8")
    print(f"Wrote {OUT} ({OUT.stat().st_size:,} bytes), target duration {total:.3f}s")
    print(f"Wrote {SRT_OUT}")


if __name__ == "__main__":
    main()
