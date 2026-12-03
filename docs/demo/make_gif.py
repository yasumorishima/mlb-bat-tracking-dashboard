"""Assemble docs/images/app_demo.gif from frames written by docs/demo/capture.js.

Usage: python docs/demo/make_gif.py <frame_dir>
Frames are screenshots of the live app; nothing is drawn or typed in except the captions.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

CAPTIONS = [
    "① 左のメニューで言語（日本語）とシーズンを選ぶ",
    "① シーズンは 2025 / 2024 から選べる",
    "② 「データ読み込み」を押す",
    "③ 上位20人の棒グラフが出る（点線＝リーグ平均）",
    "④ 指標を切り替える（バットスピード・アタックアングルなど）",
    "⑤ アタックアングル（バットの入る角度）の上位20人に変わった",
    "⑤ 下へスクロールすると20位まで見られる",
]
DUR = [1800, 1600, 1600, 2600, 1800, 2400, 3500]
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
