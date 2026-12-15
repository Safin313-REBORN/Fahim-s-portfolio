#!/usr/bin/env python3
"""
Extract frames from turn.mp4 for the Cursor Tracker Portfolio.
Supports OpenCV (cv2) if installed, or ffmpeg + Pillow fallback.

Usage:
  1. Generate contact sheets of every 2nd frame to identify anchor frame numbers:
     python3 scripts/extract_frames.py assets-source/turn.mp4 --contact-sheets

  2. Export all circle frames as WebP + frames.json + center.webp + measured bgColor:
     python3 scripts/extract_frames.py assets-source/turn.mp4 --anchors '{"center":0,"up":16,"up_right":32,"right":48,"down_right":64,"down":80,"down_left":96,"left":112,"up_left":128,"end":144}'
"""

import argparse
import json
import math
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

# Screen angle convention: 0 = right, 90 = down, 180 = left, 270 = up
DIRECTION_ANGLES = {
    "up": 270.0,
    "up_right": 315.0,
    "right": 0.0,
    "down_right": 45.0,
    "down": 90.0,
    "down_left": 135.0,
    "left": 180.0,
    "up_left": 225.0,
}

ORDER = ["up", "up_right", "right", "down_right", "down", "down_left", "left", "up_left"]


def extract_raw_frames(video_path: Path, tmp_dir: Path) -> list[Path]:
    tmp_dir.mkdir(parents=True, exist_ok=True)
    pattern = str(tmp_dir / "raw_%05d.png")
    cmd = ["ffmpeg", "-y", "-i", str(video_path), "-vsync", "0", pattern]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return sorted(tmp_dir.glob("raw_*.png"))


def measure_bg_color(img: Image.Image) -> str:
    w, h = img.size
    samples = []
    for x in range(16, w - 16, max(1, w // 32)):
        samples.append(img.getpixel((x, 16))[:3])
        samples.append(img.getpixel((x, h - 17))[:3])
    for y in range(16, h - 16, max(1, h // 24)):
        samples.append(img.getpixel((16, y))[:3])
        samples.append(img.getpixel((w - 17, y))[:3])
    r = sorted(s[0] for s in samples)[len(samples) // 2]
    g = sorted(s[1] for s in samples)[len(samples) // 2]
    b = sorted(s[2] for s in samples)[len(samples) // 2]
    return f"#{r:02X}{g:02X}{b:02X}"


def build_contact_sheets(frames: list[Path], out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    every_2nd = [(i, frames[i]) for i in range(0, len(frames), 2)]
    cols, rows = 5, 4
    per_sheet = cols * rows
    thumb_w, thumb_h = 320, 180

    for s_idx in range(0, len(every_2nd), per_sheet):
        chunk = every_2nd[s_idx : s_idx + per_sheet]
        sheet = Image.new("RGB", (cols * thumb_w, rows * thumb_h), (24, 24, 24))
        draw = ImageDraw.Draw(sheet)
        for idx, (frame_num, path) in enumerate(chunk):
            r, c = divmod(idx, cols)
            with Image.open(path) as im:
                w, h = im.size
                # Center-upper crop for face close-up
                crop_box = (int(w * 0.25), int(h * 0.05), int(w * 0.75), int(h * 0.72))
                face = im.crop(crop_box).resize((thumb_w, thumb_h), Image.Resampling.LANCZOS)
            x0, y0 = c * thumb_w, r * thumb_h
            sheet.paste(face, (x0, y0))
            draw.rectangle([x0 + 6, y0 + 6, x0 + 82, y0 + 30], fill=(0, 0, 0))
            draw.text((x0 + 12, y0 + 11), f"#{frame_num}", fill=(255, 220, 80))
        sheet_path = out_dir / f"sheet_{s_idx // per_sheet + 1:02d}.jpg"
        sheet.save(sheet_path, quality=90)
        print(f"Saved contact sheet: {sheet_path}")


def lerp_angle(a0: float, a1: float, t: float) -> float:
    diff = (a1 - a0 + 180.0) % 360.0 - 180.0
    return (a0 + diff * t) % 360.0


def export_portfolio_frames(
    frames: list[Path],
    out_dir: Path,
    anchors: dict[str, int] | None = None,
) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    n = len(frames)
    if n == 0:
        raise RuntimeError("No frames extracted from video.")

    if anchors is None:
        # Default uniform circle distribution assuming center -> up -> ... -> up_left -> center
        spoke_in_end = max(1, int(n * 0.10))
        spoke_out_start = min(n - 1, int(n * 0.90))
        anchors = {"center": 0, "end": n - 1}
        span = max(8, spoke_out_start - spoke_in_end)
        for idx, name in enumerate(ORDER):
            anchors[name] = spoke_in_end + round(idx * span / len(ORDER))

    with Image.open(frames[anchors.get("center", 0)]) as first_im:
        bg_color = measure_bg_color(first_im)
        first_im.save(out_dir / "center.webp", "WEBP", quality=90, method=4)

    circle_indices = [(anchors[k], DIRECTION_ANGLES[k]) for k in ORDER if k in anchors]
    circle_indices.sort(key=lambda x: x[0])

    frame_entries = []
    # Build circle frames between first anchor and last anchor (wrapping back to first)
    for seg_i in range(len(circle_indices)):
        f_start, a_start = circle_indices[seg_i]
        if seg_i + 1 < len(circle_indices):
            f_end, a_end = circle_indices[seg_i + 1]
        else:
            f_end = anchors.get("end", n - 1)
            a_end = circle_indices[0][1]

        count = max(1, f_end - f_start)
        for f_idx in range(f_start, f_end):
            t = (f_idx - f_start) / count
            angle = round(lerp_angle(a_start, a_end, t), 2)
            filename = f"frame_{f_idx:04d}.webp"
            with Image.open(frames[f_idx]) as im:
                im.save(out_dir / filename, "WEBP", quality=88, method=4)
            frame_entries.append({"file": filename, "angle": angle})

    # Optional spoke: center -> up
    spokes = {}
    up_idx = anchors.get("up", 0)
    center_idx = anchors.get("center", 0)
    if up_idx > center_idx + 1:
        spoke_files = []
        for f_idx in range(center_idx, up_idx + 1):
            filename = f"spoke_up_{f_idx:04d}.webp"
            with Image.open(frames[f_idx]) as im:
                im.save(out_dir / filename, "WEBP", quality=88, method=4)
            spoke_files.append(filename)
        spokes["up"] = {"startAngle": 270.0, "frames": spoke_files}

    manifest = {
        "bgColor": bg_color,
        "center": "center.webp",
        "totalFrames": len(frame_entries),
        "frames": frame_entries,
        "spokes": spokes,
    }
    (out_dir / "frames.json").write_text(json.dumps(manifest, indent=2))
    print(f"Exported {len(frame_entries)} circle frames + center.webp to {out_dir}")
    print(f"Measured background color: {bg_color}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("video", type=Path, help="Path to turn.mp4")
    parser.add_argument("--contact-sheets", action="store_true", help="Only generate contact sheets")
    parser.add_argument("--anchors", type=str, default=None, help="JSON dict of anchor frame numbers")
    parser.add_argument("--out", type=Path, default=Path("public/frames"), help="Output directory")
    args = parser.parse_args()

    if not args.video.exists():
        print(f"Error: video not found at {args.video}", file=sys.stderr)
        sys.exit(1)

    with tempfile.TemporaryDirectory() as tmp:
        frames = extract_raw_frames(args.video, Path(tmp))
        print(f"Extracted {len(frames)} raw frames from {args.video}")
        if args.contact_sheets:
            build_contact_sheets(frames, Path("assets-source/contact_sheets"))
        else:
            anchors = json.loads(args.anchors) if args.anchors else None
            export_portfolio_frames(frames, args.out, anchors)


if __name__ == "__main__":
    main()
