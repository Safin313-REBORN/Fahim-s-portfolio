#!/usr/bin/env python3
"""
Generate 144 smooth 360-degree head-turn WebP frames + center.webp + spoke_up frames
from assets-source/face.jpg using a smooth 2.5D Pillow mesh warp with locked shoulders
and exact measured background color.
"""

import json
import math
from pathlib import Path
from PIL import Image

FACE_PATH = Path("/home/safin313/.gemini/antigravity/scratch/fahim-cursor-portfolio/assets-source/face.jpg")
OUT_DIR = Path("/home/safin313/.gemini/antigravity/scratch/fahim-cursor-portfolio/public/frames")


def measure_bg_color(img: Image.Image) -> str:
    w, h = img.size
    samples = []
    for x in range(16, w - 16, max(1, w // 24)):
        samples.append(img.getpixel((x, 16))[:3])
        samples.append(img.getpixel((x, h - 17))[:3])
    r = sorted(s[0] for s in samples)[len(samples) // 2]
    g = sorted(s[1] for s in samples)[len(samples) // 2]
    b = sorted(s[2] for s in samples)[len(samples) // 2]
    return f"#{r:02X}{g:02X}{b:02X}"


def warp_head_gaze(base: Image.Image, dx: float, dy: float) -> Image.Image:
    """
    Apply a smooth 2.5D head-and-eye turn mesh to base portrait.
    Shoulders/sweater (y >= 0.73) and frame borders remain locked.
    """
    w, h = base.size
    cols, rows = 16, 12
    cx, cy = 0.50, 0.44  # Face center normalized

    # Build grid of destination quads & source quads
    def disp(nx: float, ny: float) -> tuple[float, float]:
        # Distance from face center
        rx = (nx - cx) / 0.19
        ry = (ny - cy) / 0.28
        r2 = rx * rx + ry * ry
        # Smooth Gaussian-like falloff on head, zero at borders and below shoulders
        head_weight = math.exp(-0.85 * r2)
        shoulder_lock = max(0.0, min(1.0, (0.74 - ny) / 0.14))
        border_lock = (
            min(1.0, nx / 0.12)
            * min(1.0, (1.0 - nx) / 0.12)
            * min(1.0, ny / 0.10)
        )
        weight = head_weight * shoulder_lock * border_lock

        # Eye/nose/face center shifts toward gaze (so inverse map shifts source opposite)
        # Max ~22px horizontal, ~14px vertical
        ox = dx * 22.0 * weight
        oy = dy * 14.0 * weight
        return (nx * w - ox, ny * h - oy)

    mesh = []
    for r in range(rows):
        y0 = int(round(r * h / rows))
        y1 = int(round((r + 1) * h / rows))
        ny0 = r / rows
        ny1 = (r + 1) / rows
        for c in range(cols):
            x0 = int(round(c * w / cols))
            x1 = int(round((c + 1) * w / cols))
            nx0 = c / cols
            nx1 = (c + 1) / cols

            # Source quad: NW, SW, SE, NE
            nw = disp(nx0, ny0)
            sw = disp(nx0, ny1)
            se = disp(nx1, ny1)
            ne = disp(nx1, ny0)
            mesh.append(((x0, y0, x1, y1), (nw[0], nw[1], sw[0], sw[1], se[0], se[1], ne[0], ne[1])))

    return base.transform((w, h), Image.Transform.MESH, mesh, resample=Image.Resampling.BICUBIC)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    # Remove any old frames first
    for old in OUT_DIR.glob("*.webp"):
        old.unlink()

    with Image.open(FACE_PATH) as raw:
        base = raw.convert("RGB")
        bg_hex = measure_bg_color(base)

        # Save center.webp
        base.save(OUT_DIR / "center.webp", "WEBP", quality=90, method=4)

        # 144 circle frames (0..357.5 deg)
        total = 144
        frames = []
        for i in range(total):
            angle = (i / total) * 360.0
            rad = math.radians(angle)
            dx = math.cos(rad)
            dy = math.sin(rad)
            warped = warp_head_gaze(base, dx, dy)
            fname = f"frame_{i:04d}.webp"
            warped.save(OUT_DIR / fname, "WEBP", quality=88, method=4)
            frames.append({"file": fname, "angle": round(angle, 2)})

        # Spoke: center -> up (270 deg) in 16 frames
        spoke_files = []
        for s in range(17):
            t = s / 16.0
            warped = warp_head_gaze(base, 0.0, -t)
            fname = f"spoke_up_{s:04d}.webp"
            warped.save(OUT_DIR / fname, "WEBP", quality=88, method=4)
            spoke_files.append(fname)

    manifest = {
        "bgColor": bg_hex,
        "center": "center.webp",
        "totalFrames": len(frames),
        "frames": frames,
        "spokes": {"up": {"startAngle": 270.0, "frames": spoke_files}},
        "faceCenter": {"x": 0.50, "y": 0.44},
    }
    (OUT_DIR / "frames.json").write_text(json.dumps(manifest, indent=2))
    print(f"Generated {len(frames)} circle frames + center.webp + {len(spoke_files)} spoke frames")
    print(f"Measured background color: {bg_hex}")


if __name__ == "__main__":
    main()
