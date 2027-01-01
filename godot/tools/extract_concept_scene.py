#!/usr/bin/env python3
"""Slice approved Start concept art into spotless 2.5D parallax layers + clean GrabCut hero cats + seasonal particles."""
import os
import subprocess
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

CONCEPT = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/dcbb61e9-759d-4492-9d02-f3a7918f1405/concept_start_ghibli_ux_1798773719700.jpg"
CATS_SHEET = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/dcbb61e9-759d-4492-9d02-f3a7918f1405/cat_breeds_3d_1798766433797.jpg"
OUT_SCENE = "/home/antigravity/cat-pack-istanbul/godot/assets/scene"
os.makedirs(OUT_SCENE, exist_ok=True)


def render_svg(svg_text: str, out_png: str, w: int, h: int) -> None:
    p = out_png[:-4] + ".svg"
    with open(p, "w", encoding="utf-8") as f:
        f.write(svg_text)
    subprocess.run(["rsvg-convert", "-w", str(w), "-h", str(h), "-o", out_png, p], check=True)
    os.remove(p)


def feather_paste(dst: Image.Image, patch: Image.Image, xy: tuple[int, int], feather: int = 10) -> None:
    mask = Image.new("L", patch.size, 255)
    dr = ImageDraw.Draw(mask)
    w, h = patch.size
    for i in range(feather):
        val = int(255 * (i + 1) / (feather + 1))
        dr.rectangle([i, i, w - 1 - i, h - 1 - i], outline=val)
    dst.paste(patch, xy, mask)


def grabcut_cat(bgr_crop: np.ndarray, fgd_polys: list, pr_fgd_polys: list, bgd_polys: list, pr_bgd_polys: list = []) -> np.ndarray:
    h, w = bgr_crop.shape[:2]
    mask = np.full((h, w), cv2.GC_BGD, dtype=np.uint8)

    for poly in pr_fgd_polys:
        cv2.fillPoly(mask, [np.array(poly, dtype=np.int32)], cv2.GC_PR_FGD)
    for poly in pr_bgd_polys:
        cv2.fillPoly(mask, [np.array(poly, dtype=np.int32)], cv2.GC_PR_BGD)
    for poly in fgd_polys:
        cv2.fillPoly(mask, [np.array(poly, dtype=np.int32)], cv2.GC_FGD)
    for poly in bgd_polys:
        cv2.fillPoly(mask, [np.array(poly, dtype=np.int32)], cv2.GC_BGD)

    mask[:6, :] = cv2.GC_BGD
    mask[-5:, :] = cv2.GC_BGD
    mask[:, :6] = cv2.GC_BGD
    mask[:, -6:] = cv2.GC_BGD

    bgd_model = np.zeros((1, 65), np.float64)
    fgd_model = np.zeros((1, 65), np.float64)
    cv2.grabCut(bgr_crop, mask, None, bgd_model, fgd_model, 8, cv2.GC_INIT_WITH_MASK)

    fg_bin = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    num_lbl, labels, stats, _ = cv2.connectedComponentsWithStats(fg_bin)
    if num_lbl > 1:
        largest = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
        fg_bin = np.where(labels == largest, 255, 0).astype(np.uint8)

    kernel = np.ones((3, 3), np.uint8)
    fg_bin = cv2.morphologyEx(fg_bin, cv2.MORPH_CLOSE, kernel)
    alpha = cv2.GaussianBlur(fg_bin, (3, 3), 0.7)
    rgba = cv2.cvtColor(bgr_crop, cv2.COLOR_BGR2RGBA)
    rgba[:, :, 3] = alpha
    return rgba


def build_concept_layers() -> None:
    src = Image.open(CONCEPT).convert("RGBA")
    W, H = src.size  # 1344 x 756
    bgr_full = cv2.imread(CONCEPT)

    # --- 1. Far Layer: Sky, Clouds, and Mosque Horizon ONLY (y = 0..325) ---
    sky_bgr = bgr_full[:325, :, :].copy()
    sky_float = sky_bgr.astype(np.float32)
    top_col = np.array([235.0, 200.0, 145.0])
    mid_col = np.array([248.0, 226.0, 188.0])
    cloud_col = np.array([244.0, 246.0, 246.0])
    for y in range(0, 172):
        t = y / 172.0
        row_sky = top_col * (1.0 - t) + mid_col * t
        for x in range(405, 940):
            dx = (x - 672.0) / 266.0
            dy = (y - 98.0) / 72.0
            d2 = dx * dx + dy * dy
            if d2 < 1.05:
                w = np.clip((1.05 - d2) * 3.0, 0.0, 1.0)
                c = row_sky
                if y > 108:
                    cw = np.clip((y - 108) / 48.0, 0.0, 1.0) * (0.65 + 0.35 * np.cos((x - 672) * 0.025))
                    c = row_sky * (1.0 - cw * 0.72) + cloud_col * (cw * 0.72)
                sky_float[y, x] = sky_float[y, x] * (1.0 - w) + c * w
    sky_rgba = cv2.cvtColor(np.clip(sky_float, 0, 255).astype(np.uint8), cv2.COLOR_BGR2RGBA)
    Image.fromarray(sky_rgba).save(os.path.join(OUT_SCENE, "scene_sky_mosque.png"))

    # --- 2. Extract Hero Ragdoll cleanly via softened GrabCut ---
    rx0, ry0, rx1, ry1 = 556, 286, 810, 536  # 254 x 250
    rag_crop = bgr_full[ry0:ry1, rx0:rx1].copy()
    rag_fgd = [
        [(36, 62), (42, 34), (62, 46), (78, 46), (98, 30), (108, 62), (105, 92), (34, 90)],
        [(38, 92), (112, 86), (156, 94), (176, 128), (174, 166), (138, 174), (62, 174), (34, 134)],
        [(62, 168), (84, 168), (88, 226), (64, 226)],
        [(96, 168), (112, 168), (112, 218), (96, 218)],
        [(138, 162), (156, 162), (156, 212), (138, 212)],
        [(170, 144), (186, 144), (186, 208), (170, 208)],
        [(166, 102), (186, 62), (206, 30), (228, 30), (236, 68), (218, 114), (176, 134)],
    ]
    rag_pr = [
        [(24, 22), (120, 22), (145, 76), (175, 78), (202, 18), (244, 20), (244, 124), (202, 220), (54, 238), (24, 155)],
    ]
    rag_pr_bgd = [
        [(156, 166), (170, 166), (170, 236), (156, 236)],
    ]
    rag_bgd = [
        [(6, 6), (34, 6), (34, 82), (6, 82)],
        [(112, 4), (195, 4), (185, 76), (150, 86), (112, 74)],
        [(116, 180), (138, 180), (138, 240), (116, 240)],
        [(194, 132), (248, 132), (248, 244), (194, 244)],
        [(85, 206), (95, 206), (95, 242), (85, 242)],
        [(0, 233), (254, 233), (254, 250), (0, 250)],
    ]
    rag_rgba = grabcut_cat(rag_crop, rag_fgd, rag_pr, rag_bgd, rag_pr_bgd)
    rag_img = Image.fromarray(rag_rgba)
    bb = rag_img.getbbox()
    if bb:
        rag_img = rag_img.crop(bb)
    rag_img.save(os.path.join(OUT_SCENE, "hero_ragdoll.png"))

    # --- 3. Midground Galata Alley (clean out ALL UI, erase Ragdoll, punch sky+mosque opening) ---
    alley = src.crop((0, 0, W, 608)).copy()
    feather_paste(alley, alley.crop((96, 18, 168, 90)).transpose(Image.FLIP_LEFT_RIGHT), (22, 18), feather=10)
    feather_paste(alley, alley.crop((1174, 18, 1246, 90)).transpose(Image.FLIP_LEFT_RIGHT), (1248, 18), feather=10)
    feather_paste(alley, alley.crop((92, 336, 162, 418)).transpose(Image.FLIP_LEFT_RIGHT), (22, 336), feather=10)
    feather_paste(alley, alley.crop((1180, 336, 1250, 418)).transpose(Image.FLIP_LEFT_RIGHT), (1252, 336), feather=10)

    # Patch out baked ribbon tails overlapping side house walls cleanly without punching sky hole on roofs!
    feather_paste(alley, alley.crop((408, 168, 520, 248)).transpose(Image.FLIP_TOP_BOTTOM), (408, 88), feather=12)
    feather_paste(alley, alley.crop((822, 168, 934, 248)).transpose(Image.FLIP_TOP_BOTTOM), (822, 88), feather=12)

    # Erase Ragdoll cleanly: sample strictly OUTSIDE Ragdoll (x<562 and x>798) so zero ghost eye or tail survives!
    far_l = alley.crop((506, 290, 560, 398)).transpose(Image.FLIP_LEFT_RIGHT)
    far_r = alley.crop((802, 290, 856, 398)).transpose(Image.FLIP_LEFT_RIGHT)
    far_mid = Image.new("RGBA", (242, 108))
    far_mid.paste(far_l.resize((124, 108), Image.Resampling.BICUBIC), (0, 0))
    far_mid.paste(far_r.resize((124, 108), Image.Resampling.BICUBIC), (118, 0))
    feather_paste(alley, far_mid, (558, 290), feather=14)

    cob_l = alley.crop((468, 392, 562, 540)).transpose(Image.FLIP_LEFT_RIGHT)
    cob_r = alley.crop((800, 392, 902, 540)).transpose(Image.FLIP_LEFT_RIGHT)
    cob_mid_fill = Image.new("RGBA", (248, 148))
    cob_mid_fill.paste(cob_l.resize((126, 148), Image.Resampling.BICUBIC), (0, 0))
    cob_mid_fill.paste(cob_r.resize((126, 148), Image.Resampling.BICUBIC), (122, 0))
    feather_paste(alley, cob_mid_fill, (558, 390), feather=16)

    cob_bot = alley.crop((340, 496, 1020, 534)).transpose(Image.FLIP_TOP_BOTTOM)
    for ey in [532, 566]:
        feather_paste(alley, cob_bot.resize((760, 38), Image.Resampling.BICUBIC), (90, ey), feather=6)

    # Punch clean alpha ONLY inside the open sky corridor between left and right roofs!
    aa = np.array(alley)
    h_a, w_a = aa.shape[:2]
    yy, xx = np.mgrid[0:h_a, 0:w_a]
    left_edge = np.interp(yy, [0, 140, 275], [504, 568, 608])
    right_edge = np.interp(yy, [0, 140, 275], [842, 792, 756])
    in_corridor = (yy < 276) & (xx > left_edge) & (xx < right_edge)
    r, g, b = aa[:, :, 0].astype(float), aa[:, :, 1].astype(float), aa[:, :, 2].astype(float)
    is_dark_wood = (r < 92) & (g < 72) & (b < 58)
    hole_mask = Image.fromarray(((in_corridor & (~is_dark_wood)) * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(1.5))
    aa[:, :, 3] = np.clip(255 - np.array(hole_mask), 0, 255).astype(np.uint8)
    Image.fromarray(aa).save(os.path.join(OUT_SCENE, "scene_alley_clean.png"))

    # --- 4. Clean Translucent Ghibli Sunbeam Overlay ---
    sb = Image.new("RGBA", (W, 560), (0, 0, 0, 0))
    dr_sb = ImageDraw.Draw(sb)
    for bx, bw, op in [(140, 180, 26), (390, 220, 32), (680, 160, 22), (960, 170, 18)]:
        dr_sb.polygon([(bx, 0), (bx + bw, 0), (bx + bw + 340, 560), (bx + 340, 560)], fill=(255, 245, 200, op))
    sb = sb.filter(ImageFilter.GaussianBlur(24))
    sb.save(os.path.join(OUT_SCENE, "scene_sunbeams.png"))


def extract_sheet_cats() -> None:
    bgr_sheet = cv2.imread(CATS_SHEET)

    # 1. Ginger Maine Coon
    mc = bgr_sheet[62:674, 470:940].copy()
    mc_fgd = [
        [(54, 130), (62, 54), (105, 86), (146, 86), (178, 46), (195, 130), (175, 195), (68, 195)],
        [(55, 196), (186, 196), (295, 224), (314, 360), (292, 445), (66, 445), (42, 310)],
        [(94, 445), (140, 445), (140, 586), (96, 586)],
        [(168, 445), (216, 445), (216, 586), (168, 586)],
        [(238, 442), (272, 442), (272, 524), (242, 524)],
        [(295, 435), (324, 435), (326, 536), (298, 536)],
        [(300, 225), (312, 112), (350, 38), (416, 44), (434, 92), (382, 165), (352, 232)],
    ]
    mc_pr = [
        [(34, 36), (212, 36), (235, 200), (290, 208), (338, 22), (450, 26), (446, 235), (352, 248), (330, 544), (226, 598), (78, 598), (32, 340)],
    ]
    mc_pr_bgd = [
        [(142, 495), (166, 495), (166, 605), (142, 605)],
        [(218, 488), (240, 488), (240, 605), (218, 605)],
        [(274, 474), (296, 474), (296, 550), (274, 550)],
    ]
    mc_bgd = [
        [(214, 18), (312, 18), (295, 204), (228, 198)],
        [(327, 455), (355, 455), (355, 550), (327, 550)],
        [(345, 246), (465, 246), (465, 608), (345, 608)],
        [(220, 540), (350, 540), (350, 608), (220, 608)],
        [(4, 420), (88, 420), (88, 608), (4, 608)],
    ]
    mc_rgba = grabcut_cat(mc, mc_fgd, mc_pr, mc_bgd, mc_pr_bgd)
    mc_img = Image.fromarray(mc_rgba)
    bb = mc_img.getbbox()
    if bb:
        mc_img = mc_img.crop(bb)
    mc_img.save(os.path.join(OUT_SCENE, "hero_mainecoon.png"))

    # 2. Turkish Van
    tv = bgr_sheet[120:674, 906:1310].copy()
    tv_fgd = [
        [(56, 130), (54, 72), (88, 106), (124, 104), (156, 66), (166, 134), (154, 200), (62, 200)],
        [(58, 202), (168, 202), (275, 242), (292, 360), (274, 405), (72, 405), (56, 310)],
        [(94, 402), (126, 402), (126, 524), (94, 524)],
        [(138, 402), (174, 402), (174, 528), (138, 528)],
        [(184, 402), (214, 402), (214, 474), (186, 474)],
        [(252, 392), (288, 392), (288, 496), (254, 496)],
        [(274, 232), (308, 140), (314, 52), (356, 36), (378, 62), (344, 146), (315, 244)],
    ]
    tv_pr = [
        [(36, 54), (182, 54), (195, 212), (270, 222), (302, 26), (390, 26), (366, 165), (324, 252), (302, 505), (185, 538), (72, 538), (42, 330)],
    ]
    tv_pr_bgd = [
        [(176, 422), (185, 422), (185, 544), (176, 544)],
        [(215, 408), (251, 408), (251, 544), (215, 544)],
    ]
    tv_bgd = [
        [(185, 24), (304, 24), (278, 215), (194, 204)],
        [(348, 86), (402, 86), (402, 260), (328, 260)],
        [(176, 480), (252, 480), (252, 548), (176, 548)],
        [(295, 254), (402, 254), (402, 548), (295, 548)],
        [(6, 395), (86, 395), (86, 548), (6, 548)],
    ]
    tv_rgba = grabcut_cat(tv, tv_fgd, tv_pr, tv_bgd, tv_pr_bgd)
    tv_img = Image.fromarray(tv_rgba)
    bb = tv_img.getbbox()
    if bb:
        tv_img = tv_img.crop(bb)
    tv_img.save(os.path.join(OUT_SCENE, "hero_turkishvan.png"))


def build_seasonal_particles() -> None:
    render_svg(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
        '<path d="M 32,6 C 48,14 54,36 32,58 C 10,36 16,14 32,6 Z" fill="#F99BB8" stroke="#C9597D" stroke-width="2.5"/>'
        '<path d="M 32,12 C 40,18 44,32 32,48 C 24,36 22,22 32,12 Z" fill="#FCC8DA" opacity="0.8"/>'
        '</svg>',
        os.path.join(OUT_SCENE, "pt_petal.png"), 64, 64
    )
    render_svg(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
        '<defs><radialGradient id="g" cx="50%" cy="50%" r="50%">'
        '<stop offset="0%" stop-color="#FFFCE0" stop-opacity="1"/>'
        '<stop offset="45%" stop-color="#FFE182" stop-opacity="0.75"/>'
        '<stop offset="100%" stop-color="#FFD050" stop-opacity="0"/>'
        '</radialGradient></defs>'
        '<circle cx="32" cy="32" r="28" fill="url(#g)"/>'
        '</svg>',
        os.path.join(OUT_SCENE, "pt_mote.png"), 64, 64
    )
    render_svg(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
        '<path d="M 32,6 C 46,18 52,38 32,54 C 12,38 18,18 32,6 Z" fill="#E67E35" stroke="#7A3614" stroke-width="2.5"/>'
        '<line x1="32" y1="14" x2="32" y2="58" stroke="#7A3614" stroke-width="2.5" stroke-linecap="round"/>'
        '<line x1="32" y1="28" x2="42" y2="22" stroke="#7A3614" stroke-width="2"/>'
        '<line x1="32" y1="36" x2="22" y2="30" stroke="#7A3614" stroke-width="2"/>'
        '</svg>',
        os.path.join(OUT_SCENE, "pt_leaf.png"), 64, 64
    )
    render_svg(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
        '<g stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round" opacity="0.92">'
        '<line x1="32" y1="8" x2="32" y2="56"/>'
        '<line x1="11" y1="20" x2="53" y2="44"/>'
        '<line x1="53" y1="20" x2="11" y2="44"/>'
        '<circle cx="32" cy="32" r="6" fill="#E8F6FF" stroke="none"/>'
        '</g></svg>',
        os.path.join(OUT_SCENE, "pt_snow.png"), 64, 64
    )


def main() -> None:
    build_concept_layers()
    extract_sheet_cats()
    build_seasonal_particles()
    print("Spotless GrabCut + Parallax concept scene extracted.")


if __name__ == "__main__":
    main()
