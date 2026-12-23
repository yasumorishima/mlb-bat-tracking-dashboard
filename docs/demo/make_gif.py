"""Assemble docs/images/app_demo.gif from frames written by docs/demo/capture.js.

Usage: python docs/demo/make_gif.py <frame_dir>
Frames are screenshots of the static site; nothing is drawn or typed in except the captions.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

CAPTIONS = {
    1: "① 計測された速さのまま、同時に振らせて比べる",
    2: "② 当たる瞬間のバットの向き（緑が理想の範囲）",
    3: "③ 振りの傾き：縦振りか、横振りか",
    4: "④ 上から見て、どこでボールに当てているか",
    5: "⑤ ランキングから、上位の選手をそのまま3Dで",
}
FONT = "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc"
W, BAR = 760, 44


def main(src):
    src, font = Path(src), ImageFont.truetype(FONT, 21)
    frames, dur = [], []
    for n, cap in CAPTIONS.items():
        shots = sorted(src.glob(f"f_{n}_*.png"))
        assert shots, f"no frames for {n}"
        for i, f in enumerate(shots):
            im = Image.open(f).convert("RGB")
            im = im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)
            out = Image.new("RGB", (W, im.height + BAR), "#24548a")
            out.paste(im, (0, BAR))
            ImageDraw.Draw(out).text((14, 10), cap, font=font, fill="white")
            frames.append(out.quantize(colors=96, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE))
            dur.append(2400 if i == len(shots) - 1 else 130)
    dst = Path(__file__).resolve().parents[1] / "images" / "app_demo.gif"
    frames[0].save(dst, save_all=True, append_images=frames[1:], duration=dur, loop=0, optimize=True)
    print(dst, dst.stat().st_size)


if __name__ == "__main__":
    main(sys.argv[1])
