#!/usr/bin/env python3
"""Slice crisp, spotless Stage 2 Ghibli HUD sprites from concept_hud_ghibli_ux_1798773731505.jpg."""
import os
import cv2
import numpy as np
from PIL import Image, ImageFilter

SRC = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/dcbb61e9-759d-4492-9d02-f3a7918f1405/concept_hud_ghibli_ux_1798773731505.jpg"
OUT_DIR = "/home/antigravity/cat-pack-istanbul/godot/assets/hud"
SCRATCH = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/dcbb61e9-759d-4492-9d02-f3a7918f1405/scratch"


def save_rgba(arr, name):
    os.makedirs(OUT_DIR, exist_ok=True)
    p = os.path.join(OUT_DIR, name)
    Image.fromarray(arr, "RGBA").save(p)
    print("Saved", p, arr.shape)


def cut_circle(img_rgb, cx, cy, r, feather=2.0, pad=3):
    H, W, _ = img_rgb.shape
    x0, y0 = max(0, int(cx - r - pad)), max(0, int(cy - r - pad))
    x1, y1 = min(W, int(cx + r + pad)), min(H, int(cy + r + pad))
    crop = img_rgb[y0:y1, x0:x1].copy()
    ch, cw, _ = crop.shape
    yy, xx = np.mgrid[0:ch, 0:cw]
    dist = np.sqrt((xx + x0 - cx) ** 2 + (yy + y0 - cy) ** 2)
    alpha = np.clip((r - dist) / max(feather, 0.5) + 0.5, 0.0, 1.0)
    rgba = np.zeros((ch, cw, 4), dtype=np.uint8)
    rgba[:, :, :3] = crop
    rgba[:, :, 3] = (alpha * 255).astype(np.uint8)
    return rgba


def clean_parchment_inpaint(rgb, x0, y0, x1, y1, luma_thresh=208, dilate_px=2):
    """Use OpenCV Telea inpainting ONLY on dark ink/icon pixels inside the text rect."""
    sub = rgb[y0:y1, x0:x1]
    luma = 0.299 * sub[:, :, 0] + 0.587 * sub[:, :, 1] + 0.114 * sub[:, :, 2]
    sat = sub.max(axis=2).astype(np.int16) - sub.min(axis=2).astype(np.int16)
    mask_local = ((luma < luma_thresh) | (sat > 42)).astype(np.uint8) * 255
    if dilate_px > 0:
        k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (dilate_px * 2 + 1, dilate_px * 2 + 1))
        mask_local = cv2.dilate(mask_local, k)
    full_mask = np.zeros(rgb.shape[:2], dtype=np.uint8)
    full_mask[y0:y1, x0:x1] = mask_local
    bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
    inpainted = cv2.inpaint(bgr, full_mask, 4, cv2.INPAINT_TELEA)
    return cv2.cvtColor(inpainted, cv2.COLOR_BGR2RGB)


def main():
    img = np.array(Image.open(SRC).convert("RGB"))

    # 1. Sundial Clock (top-left) - clean circular cut right around brass frame
    sundial = cut_circle(img, 113, 117, 100, feather=2.2, pad=3)
    save_rgba(sundial, "hud_sundial.png")

    # 2. Minimap Circle
    minimap = cut_circle(img, 255, 99, 58, feather=2.0, pad=2)
    save_rgba(minimap, "hud_minimap.png")

    # 3. District Ribbon Banner ("GALATA")
    bx0, by0, bx1, by1 = 190, 152, 324, 200
    banner = img[by0:by1, bx0:bx1].copy()
    bh, bw, _ = banner.shape
    banner_clean = clean_parchment_inpaint(banner, 18, 9, 110, 38, luma_thresh=218, dilate_px=3)
    rgba_b = np.zeros((bh, bw, 4), dtype=np.uint8)
    rgba_b[:, :, :3] = banner_clean
    yy, xx = np.mgrid[0:bh, 0:bw]
    mask = (yy >= 8) & (yy <= 41) & (xx >= 6) & (xx <= bw - 6)
    notch = (xx > bw - 18) & (np.abs(yy - 24) < (xx - (bw - 18)) * 0.8)
    mask = mask & (~notch)
    rgba_b[:, :, 3] = np.array(Image.fromarray((mask.astype(np.uint8) * 255)).filter(ImageFilter.GaussianBlur(0.8)))
    save_rgba(rgba_b, "hud_district_ribbon.png")

    # 4. Quest Scroll (top-right)
    qx0, qy0, qx1, qy1 = 1024, 15, 1344, 142
    quest = img[qy0:qy1, qx0:qx1].copy()
    qh, qw, _ = quest.shape
    # Erase "QUEST: Find the fish vendor [fish]" cleanly without touching the pushpin (x>=260, y<=52)
    quest_clean = clean_parchment_inpaint(quest, 40, 32, 260, 110, luma_thresh=222, dilate_px=3)
    quest_clean = clean_parchment_inpaint(quest_clean, 260, 56, 316, 110, luma_thresh=224, dilate_px=4)
    rgba_q = np.zeros((qh, qw, 4), dtype=np.uint8)
    rgba_q[:, :, :3] = quest_clean
    yy, xx = np.mgrid[0:qh, 0:qw]
    scroll_body = (xx >= 17) & (yy >= 29) & (yy <= 116)
    left_curl = (xx >= 5) & (xx <= 45) & (yy >= 86) & (yy <= 121)
    top_curl = (xx >= 17) & (xx <= 54) & (yy >= 26) & (yy <= 52)
    pin = ((xx - 285) ** 2 + (yy - 21) ** 2) <= 20 ** 2
    qmask = scroll_body | left_curl | top_curl | pin
    rgba_q[:, :, 3] = np.array(Image.fromarray((qmask.astype(np.uint8) * 255)).filter(ImageFilter.GaussianBlur(0.9)))
    save_rgba(rgba_q, "hud_quest_scroll.png")

    # 5. Clean translucent Virtual Joystick Ring + Paw Knob (no cobblestone baked inside!)
    sz = 196
    jr = np.zeros((sz, sz, 4), dtype=np.uint8)
    yy, xx = np.mgrid[0:sz, 0:sz]
    c = sz / 2.0
    dist = np.sqrt((xx - c) ** 2 + (yy - c) ** 2)
    # Soft cream disk
    in_disk = dist <= 91.0
    jr[in_disk] = [245, 236, 218, 48]
    # Crisp outer rim & inner guide ring
    rim1 = (dist >= 87.5) & (dist <= 92.5)
    rim2 = (dist >= 68.0) & (dist <= 71.0)
    jr[rim1] = [248, 240, 224, 215]
    jr[rim2] = [248, 240, 224, 150]
    # 4 directional arrow triangles & diagonal ticks matching concept
    ang = np.arctan2(yy - c, xx - c)
    for k in range(4):
        a0 = k * np.pi / 2.0 + np.pi / 4.0
        da = np.abs(np.arctan2(np.sin(ang - a0), np.cos(ang - a0)))
        tick = (da < 0.025) & (dist >= 73.0) & (dist <= 85.0)
        jr[tick] = [165, 138, 108, 165]
    # Cardinal triangles
    for dx, dy in [(0, -1), (0, 1), (-1, 0), (1, 0)]:
        tip = np.array([c + dx * 85, c + dy * 85])
        base_c = np.array([c + dx * 75, c + dy * 75])
        perp = np.array([-dy, dx]) * 7.5
        # rasterize triangle
        p1, p2, p3 = tip, base_c + perp, base_c - perp
        pts = np.array([p1, p2, p3], dtype=np.int32)
        cv2.fillConvexPoly(jr, pts, (112, 88, 66, 215))
    save_rgba(jr, "hud_joy_ring.png")

    joy_knob = cut_circle(img, 145, 616, 37, feather=2.0, pad=2)
    save_rgba(joy_knob, "hud_joy_knob.png")

    # 6. Bottom 3-Slot Wooden Pack Tray
    tx0, ty0, tx1, ty1 = 520, 673, 822, 756
    tray = img[ty0:ty1, tx0:tx1].copy()
    th, tw, _ = tray.shape
    rgba_t = np.zeros((th, tw, 4), dtype=np.uint8)
    rgba_t[:, :, :3] = tray
    yy, xx = np.mgrid[0:th, 0:tw]
    tmask = (yy >= 31) & (xx >= 6) & (xx <= tw - 6)
    for mx in (72, 151, 230):
        tmask |= ((xx - mx) ** 2 + (yy - 39) ** 2) <= 33 ** 2
    rgba_t[:, :, 3] = np.array(Image.fromarray((tmask.astype(np.uint8) * 255)).filter(ImageFilter.GaussianBlur(0.8)))
    save_rgba(rgba_t, "hud_pack_tray.png")

    # 7. 4 Action Medallions (Telea inpaint English text cleanly -> keep brass ring + Ghibli icon!)
    actions = [
        ("hud_btn_meow.png", 1147, 558, 48, (22, 65, 78, 86)),
        ("hud_btn_scent.png", 1253, 522, 50, (20, 64, 82, 85)),
        ("hud_btn_jump.png", 1100, 668, 52, (22, 71, 84, 90)),
        ("hud_btn_pounce.png", 1241, 656, 65, (28, 86, 108, 112)),
    ]
    for fname, cx, cy, r, tbox in actions:
        btn = cut_circle(img, cx, cy, r, feather=2.0, pad=2)
        bx0_t, by0_t, bx1_t, by1_t = tbox
        bx1_t = min(bx1_t, btn.shape[1] - 8)
        by1_t = min(by1_t, btn.shape[0] - 8)
        btn[:, :, :3] = clean_parchment_inpaint(btn[:, :, :3], bx0_t, by0_t, bx1_t, by1_t, luma_thresh=185, dilate_px=2)
        save_rgba(btn, fname)

    # Preview sheet
    sheet = Image.new("RGBA", (960, 420), (42, 62, 78, 255))
    placements = [
        ("hud_sundial.png", 10, 10, 160, 160),
        ("hud_minimap.png", 180, 15, 115, 115),
        ("hud_district_ribbon.png", 175, 140, 134, 44),
        ("hud_quest_scroll.png", 330, 15, 300, 120),
        ("hud_joy_ring.png", 15, 200, 175, 175),
        ("hud_joy_knob.png", 68, 253, 70, 70),
        ("hud_pack_tray.png", 230, 320, 300, 82),
        ("hud_btn_meow.png", 660, 200, 90, 90),
        ("hud_btn_scent.png", 765, 180, 95, 95),
        ("hud_btn_jump.png", 635, 300, 95, 95),
        ("hud_btn_pounce.png", 750, 285, 120, 120),
    ]
    for fn, px, py, pw, ph in placements:
        im = Image.open(os.path.join(OUT_DIR, fn)).resize((pw, ph), Image.LANCZOS)
        sheet.alpha_composite(im, (px, py))
    sp = os.path.join(SCRATCH, "hud_slices_sheet.png")
    sheet.save(sp)
    print("Saved HUD preview sheet:", sp)


if __name__ == "__main__":
    main()
