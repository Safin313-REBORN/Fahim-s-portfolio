#!/usr/bin/env python3
"""
Generate 144 smooth 1280x720 WebP frames + center.webp + frames.json
for the Cursor Tracker Portfolio when turn.mp4 is not yet provided.
"""

import json
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

BG_HEX = "#E3A018"
BG_RGB = (227, 160, 24)
W, H = 1280, 720
FACE_CX, FACE_CY = 640, 345  # Center of face in 16:9 frame


def draw_cartoon_fahim(dx: float, dy: float, blink: float = 0.0) -> Image.Image:
    """
    Render a soft-shaded 2D cartoon portrait of Fahim Shariar on flat #E3A018.
    dx, dy in [-1, 1] control gaze & subtle head turn (0 = right, +y = down).
    """
    img = Image.new("RGB", (W, H), BG_RGB)
    # Render at 2x for crisp anti-aliasing, then downsample
    S = 2
    cw, ch = W * S, H * S
    canvas = Image.new("RGBA", (cw, ch), (*BG_RGB, 255))
    d = ImageDraw.Draw(canvas)

    cx = FACE_CX * S
    cy = FACE_CY * S

    # Head turn offsets (eyes lead, head follows gently)
    hx = dx * 18 * S
    hy = dy * 12 * S
    ex = dx * 12 * S
    ey = dy * 9 * S

    # --- Locked shoulders & off-white knit sweater ---
    # Neck shadow
    d.rounded_rectangle(
        [cx - 46 * S, cy + 95 * S, cx + 46 * S, cy + 215 * S],
        radius=28 * S,
        fill=(188, 134, 96, 255),
    )
    # Neck
    d.rounded_rectangle(
        [cx - 44 * S + hx * 0.15, cy + 88 * S, cx + 44 * S + hx * 0.15, cy + 200 * S],
        radius=26 * S,
        fill=(214, 159, 118, 255),
    )
    # Neck chin shadow
    d.ellipse(
        [cx - 52 * S + hx * 0.35, cy + 88 * S + hy * 0.35, cx + 52 * S + hx * 0.35, cy + 148 * S + hy * 0.35],
        fill=(176, 121, 84, 255),
    )

    # Sweater body (locked at bottom)
    d.chord(
        [cx - 255 * S, cy + 170 * S, cx + 255 * S, cy + 560 * S],
        start=180,
        end=360,
        fill=(244, 239, 229, 255),
    )
    d.rectangle([cx - 255 * S, cy + 355 * S, cx + 255 * S, ch], fill=(244, 239, 229, 255))
    # Subtle sweater shading & knit collar
    d.arc(
        [cx - 72 * S, cy + 150 * S, cx + 72 * S, cy + 235 * S],
        start=0,
        end=180,
        fill=(214, 206, 192, 255),
        width=10 * S,
    )
    d.arc(
        [cx - 64 * S, cy + 146 * S, cx + 64 * S, cy + 225 * S],
        start=0,
        end=180,
        fill=(232, 226, 214, 255),
        width=6 * S,
    )

    # --- Back hair (volume behind ears) ---
    d.ellipse(
        [cx - 118 * S + hx * 0.55, cy - 155 * S + hy * 0.55, cx + 118 * S + hx * 0.55, cy + 45 * S + hy * 0.55],
        fill=(24, 21, 22, 255),
    )

    # --- Ears (shift opposite to head turn for 3D depth) ---
    ear_lx = cx - 102 * S + hx * 0.35
    ear_rx = cx + 102 * S + hx * 0.35
    ear_y = cy + 6 * S + hy * 0.5
    d.ellipse([ear_lx - 18 * S, ear_y - 28 * S, ear_lx + 18 * S, ear_y + 28 * S], fill=(205, 148, 108, 255))
    d.ellipse([ear_rx - 18 * S, ear_y - 28 * S, ear_rx + 18 * S, ear_y + 28 * S], fill=(205, 148, 108, 255))
    d.arc([ear_lx - 9 * S, ear_y - 16 * S, ear_lx + 8 * S, ear_y + 14 * S], 90, 270, fill=(166, 112, 78, 255), width=3 * S)
    d.arc([ear_rx - 8 * S, ear_y - 16 * S, ear_rx + 9 * S, ear_y + 14 * S], 270, 90, fill=(166, 112, 78, 255), width=3 * S)

    # --- Head / Face base ---
    fcx = cx + hx
    fcy = cy + hy
    # Jaw/face shape
    d.ellipse(
        [fcx - 104 * S, fcy - 122 * S, fcx + 104 * S, fcy + 122 * S],
        fill=(218, 163, 122, 255),
    )
    # Soft painterly cheek blush
    blush = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    bd = ImageDraw.Draw(blush)
    bd.ellipse([fcx - 76 * S, fcy + 18 * S, fcx - 32 * S, fcy + 48 * S], fill=(216, 118, 98, 70))
    bd.ellipse([fcx + 32 * S, fcy + 18 * S, fcx + 76 * S, fcy + 48 * S], fill=(216, 118, 98, 70))
    blush = blush.filter(ImageFilter.GaussianBlur(radius=8 * S))
    canvas = Image.alpha_composite(canvas, blush)
    d = ImageDraw.Draw(canvas)

    # --- Neat short full beard & mustache ---
    # Beard wrap along jawline
    d.chord(
        [fcx - 104 * S, fcy - 30 * S, fcx + 104 * S, fcy + 124 * S],
        start=10,
        end=170,
        fill=(34, 29, 28, 235),
    )
    # Carve out lower cheek/mouth skin inside beard
    d.ellipse(
        [fcx - 66 * S, fcy + 26 * S, fcx + 66 * S, fcy + 95 * S],
        fill=(218, 163, 122, 255),
    )
    # Chin beard patch
    d.chord(
        [fcx - 42 * S, fcy + 58 * S, fcx + 42 * S, fcy + 123 * S],
        start=15,
        end=165,
        fill=(34, 29, 28, 235),
    )
    # Mustache
    d.arc(
        [fcx - 34 * S, fcy + 44 * S, fcx + 34 * S, fcy + 74 * S],
        start=195,
        end=345,
        fill=(30, 25, 24, 245),
        width=9 * S,
    )

    # --- Closed-mouth warm smile ---
    d.arc(
        [fcx - 24 * S, fcy + 52 * S, fcx + 24 * S, fcy + 76 * S],
        start=15,
        end=165,
        fill=(142, 76, 66, 255),
        width=4 * S,
    )

    # --- Nose (shifts slightly more for 3D depth) ---
    nx = fcx + dx * 6 * S
    ny = fcy + 22 * S + dy * 4 * S
    d.arc([nx - 14 * S, ny - 4 * S, nx + 14 * S, ny + 18 * S], start=15, end=165, fill=(168, 112, 78, 255), width=4 * S)
    d.line([nx - 3 * S, fcy - 12 * S, nx - 5 * S, ny + 2 * S], fill=(185, 128, 92, 160), width=3 * S)

    # --- Eyes ---
    eye_y = fcy - 12 * S + dy * 3 * S
    for side in (-1, 1):
        ecx = fcx + side * 42 * S + dx * 4 * S
        ew, eh = 22 * S, 15 * S * (1.0 - blink * 0.9)
        # Sclera
        d.ellipse([ecx - ew, eye_y - eh, ecx + ew, eye_y + eh], fill=(250, 248, 244, 255))
        if blink < 0.75:
            # Iris + pupil (eyes lead the head!)
            ix = ecx + ex * 0.78
            iy = eye_y + ey * 0.65
            ir = 11 * S
            d.ellipse([ix - ir, iy - ir, ix + ir, iy + ir], fill=(48, 30, 22, 255))
            pr = 5.5 * S
            d.ellipse([ix - pr, iy - pr, ix + pr, iy + pr], fill=(16, 12, 12, 255))
            # Catchlights
            d.ellipse([ix - 4.5 * S, iy - 5.5 * S, ix + 0.5 * S, iy - 0.5 * S], fill=(255, 255, 255, 245))
            d.ellipse([ix + 2.5 * S, iy + 2.0 * S, ix + 5.0 * S, iy + 4.5 * S], fill=(255, 255, 255, 190))
        # Upper lash line
        d.arc([ecx - ew - 2 * S, eye_y - eh - 2 * S, ecx + ew + 2 * S, eye_y + eh + 2 * S], start=190, end=350, fill=(28, 22, 20, 255), width=4 * S)

        # Eyebrows
        brow_y = eye_y - 26 * S - max(0.0, -dy) * 4 * S
        if side == -1:
            d.arc([ecx - 26 * S, brow_y - 10 * S, ecx + 26 * S, brow_y + 18 * S], start=195, end=340, fill=(26, 22, 22, 255), width=7 * S)
        else:
            d.arc([ecx - 26 * S, brow_y - 10 * S, ecx + 26 * S, brow_y + 18 * S], start=200, end=345, fill=(26, 22, 22, 255), width=7 * S)

    # --- Thick wavy dark hair styled slightly up ---
    hair_cx = fcx + hx * 0.15
    hair_cy = fcy - 98 * S + hy * 0.15
    # Main hair crown
    d.ellipse([hair_cx - 110 * S, hair_cy - 68 * S, hair_cx + 110 * S, hair_cy + 46 * S], fill=(24, 21, 22, 255))
    # Wavy swoop puffs on top
    d.ellipse([hair_cx - 82 * S, hair_cy - 86 * S, hair_cx + 22 * S, hair_cy - 4 * S], fill=(28, 24, 26, 255))
    d.ellipse([hair_cx - 14 * S, hair_cy - 92 * S, hair_cx + 88 * S, hair_cy - 6 * S], fill=(22, 19, 20, 255))
    d.ellipse([hair_cx - 108 * S, hair_cy - 34 * S, hair_cx - 48 * S, hair_cy + 42 * S], fill=(24, 21, 22, 255))
    d.ellipse([hair_cx + 48 * S, hair_cy - 34 * S, hair_cx + 108 * S, hair_cy + 42 * S], fill=(24, 21, 22, 255))
    # Subtle warm highlight strand on hair
    d.arc([hair_cx - 58 * S, hair_cy - 76 * S, hair_cx + 42 * S, hair_cy - 20 * S], start=205, end=315, fill=(58, 50, 52, 255), width=5 * S)

    # Downsample cleanly to 1280x720 RGB
    out = canvas.convert("RGB").resize((W, H), Image.Resampling.LANCZOS)
    return out


def main() -> None:
    out_dir = Path("/home/safin313/.gemini/antigravity/scratch/fahim-cursor-portfolio/public/frames")
    out_dir.mkdir(parents=True, exist_ok=True)

    # Center frame
    center_im = draw_cartoon_fahim(0.0, 0.0, blink=0.0)
    center_im.save(out_dir / "center.webp", "WEBP", quality=90, method=4)

    # 144 circle frames (0.0 to 357.5 deg in 2.5 deg steps)
    total = 144
    frames = []
    for i in range(total):
        angle = (i / total) * 360.0
        rad = math.radians(angle)
        dx = math.cos(rad)
        dy = math.sin(rad)
        im = draw_cartoon_fahim(dx, dy, blink=0.0)
        fname = f"frame_{i:04d}.webp"
        im.save(out_dir / fname, "WEBP", quality=88, method=4)
        frames.append({"file": fname, "angle": round(angle, 2)})

    # Spoke: center -> up (270 deg) in 16 frames
    spoke_files = []
    for s in range(17):
        t = s / 16.0
        im = draw_cartoon_fahim(0.0, -t, blink=0.0)
        fname = f"spoke_up_{s:04d}.webp"
        im.save(out_dir / fname, "WEBP", quality=88, method=4)
        spoke_files.append(fname)

    manifest = {
        "bgColor": BG_HEX,
        "center": "center.webp",
        "totalFrames": len(frames),
        "frames": frames,
        "spokes": {"up": {"startAngle": 270.0, "frames": spoke_files}},
        "faceCenter": {"x": FACE_CX / W, "y": FACE_CY / H},
    }
    (out_dir / "frames.json").write_text(json.dumps(manifest, indent=2))
    print(f"Generated {len(frames)} frames + center.webp + 17 spoke frames in {out_dir}")


if __name__ == "__main__":
    main()
