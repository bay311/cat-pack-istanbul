#!/usr/bin/env python3
"""Fast (<0.5s) leak-proof sealed-contour alpha extraction for generated Ghibli cats + Ragdoll cleanup."""
import cv2
import numpy as np
from PIL import Image, ImageDraw

OUT = "/home/antigravity/cat-pack-istanbul/godot/assets/scene"
SRCS = [
    ("hero_mainecoon.png", "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/dcbb61e9-759d-4492-9d02-f3a7918f1405/hero_mainecoon_ghibli_1798784495769.jpg"),
    ("hero_turkishvan.png", "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/dcbb61e9-759d-4492-9d02-f3a7918f1405/hero_turkishvan_ghibli_1798784496345.jpg"),
]

for out_name, path in SRCS:
    bgr = cv2.imread(path)
    bgr_p = cv2.copyMakeBorder(bgr, 12, 12, 12, 12, cv2.BORDER_CONSTANT, value=(255, 255, 255))
    h, w = bgr_p.shape[:2]

    # Sealed barrier: any pixel darker than pure white (< 236 in any channel)
    ink_or_fur = (bgr_p.min(axis=2) < 236).astype(np.uint8) * 255
    sealed = cv2.dilate(ink_or_fur, np.ones((7, 7), np.uint8))

    open_white = (sealed == 0).astype(np.uint8)
    n_lbl, labels, stats, centroids = cv2.connectedComponentsWithStats(open_white)
    ext_labels = {int(labels[0, 0])}

    # Check bottom leg-arch components fast via precomputed stats (O(n_lbl))
    min_ch = bgr_p.min(axis=2)
    for lbl in range(1, n_lbl):
        if lbl in ext_labels:
            continue
        area = int(stats[lbl, cv2.CC_STAT_AREA])
        top = int(stats[lbl, cv2.CC_STAT_TOP])
        bot = top + int(stats[lbl, cv2.CC_STAT_HEIGHT])
        if area > 150 and bot > int(h * 0.80) and top > int(h * 0.65):
            # Only exclude enclosed arch if pixels are pure white (> 248)
            if float(np.median(min_ch[labels == lbl])) > 248.0:
                ext_labels.add(lbl)

    ext_mask = np.isin(labels, list(ext_labels)).astype(np.uint8) * 255
    ext_mask = cv2.dilate(ext_mask, np.ones((7, 7), np.uint8))
    fg_bin = 255 - ext_mask

    nc, clab, cstats, _ = cv2.connectedComponentsWithStats(fg_bin)
    if nc > 1:
        lg = 1 + int(np.argmax(cstats[1:, cv2.CC_STAT_AREA]))
        fg_bin = np.where(clab == lg, 255, 0).astype(np.uint8)

    alpha = cv2.GaussianBlur(fg_bin, (3, 3), 0.55)
    rgba = cv2.cvtColor(bgr_p, cv2.COLOR_BGR2RGBA)
    rgba[:, :, 3] = alpha
    im = Image.fromarray(rgba)
    bb = im.getbbox()
    if bb:
        im = im.crop(bb)
    im.thumbnail((520, 520), Image.Resampling.LANCZOS)
    im.save(f"{OUT}/{out_name}")
    print("Saved", out_name, im.size)

# Build trio preview sheet
sheet = Image.new("RGBA", (1200, 420), (190, 210, 225, 255))
dr = ImageDraw.Draw(sheet)
for y in range(0, 420, 20):
    for x in range(0, 1200, 20):
        if ((x // 20) + (y // 20)) % 2 == 0:
            dr.rectangle([x, y, x + 19, y + 19], fill=(215, 228, 238, 255))
for i, n in enumerate(["hero_ragdoll.png", "hero_mainecoon.png", "hero_turkishvan.png"]):
    im = Image.open(f"{OUT}/{n}").convert("RGBA")
    im.thumbnail((360, 380), Image.Resampling.LANCZOS)
    sheet.paste(im, (i * 400 + (400 - im.width) // 2, (420 - im.height) // 2), im)
sheet.convert("RGB").save("/tmp/hero_cats_trio.png")
print("Saved /tmp/hero_cats_trio.png")
