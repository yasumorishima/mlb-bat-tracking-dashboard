"""Assemble docs/images/app_demo.gif from frames written by docs/demo/capture.js.

Usage: python docs/demo/make_gif.py <frame_dir>
Frames are screenshots of the static site (GitHub Pages); nothing is drawn or typed in except the captions.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

CAPTIONS = [
    "① 開くとすぐ、いちばん速く振った打者と上位20人（線の長さ＝平均との差）",
    "② 名前で探すと、その選手が何位かがわかる（漢字でも探せる）",
    "③ 見る数字を「理想の角度で振れた割合」に切り替える",
    "④ 選手を並べると、全選手の中のどこにいるかがわかる",
    "⑤ 全30球団の打線を平均と比べる",
    "⑥ WBC出場国：MLBに人数がそろう国だけで順位をつける",
]
DUR = [2600, 1800, 2400, 2800, 2600, 3500]
FONT = "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc"
W = 820


def main(src):
    src = Path(src)
    font = ImageFont.truetype(FONT, 22)
    frames = []
    for i, cap in enumerate(CAPTIONS, 1):
        im = Image.open(src / f"f_{i}.png").convert("RGB")
        im = im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)
        bar = 46
        out = Image.new("RGB", (W, im.height + bar), "#1f2937")
        out.paste(im, (0, bar))
        ImageDraw.Draw(out).text((14, 11), cap, font=font, fill="white")
        frames.append(out.quantize(colors=128, method=Image.Quantize.MEDIANCUT))
    dst = Path(__file__).resolve().parents[1] / "images" / "app_demo.gif"
    frames[0].save(dst, save_all=True, append_images=frames[1:], duration=DUR, loop=0, optimize=True)
    print(dst, dst.stat().st_size)


if __name__ == "__main__":
    main(sys.argv[1])
