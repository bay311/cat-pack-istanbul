#!/usr/bin/env python3
"""Generate warm, painterly Studio Ghibli ink-line + cel-shaded vector assets via SVG -> rsvg-convert."""
import math
import os
import random
import subprocess

TEX_DIR = "/home/antigravity/cat-pack-istanbul/godot/assets/textures"
os.makedirs(TEX_DIR, exist_ok=True)
INK = "#472E20"


def render_svg(svg_text: str, out_png: str, width: int, height: int) -> None:
    svg_path = out_png[:-4] + ".svg"
    with open(svg_path, "w", encoding="utf-8") as f:
        f.write(svg_text)
    subprocess.run(
        ["rsvg-convert", "-w", str(width), "-h", str(height), "-o", out_png, svg_path],
        check=True,
    )
    os.remove(svg_path)


def build_sky() -> None:
    svg = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 1024">',
        '<defs>',
        '  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">',
        '    <stop offset="0%" stop-color="#2D7EC8"/>',
        '    <stop offset="28%" stop-color="#58A9E4"/>',
        '    <stop offset="48%" stop-color="#9BD5F4"/>',
        '    <stop offset="62%" stop-color="#D7EEFA"/>',
        '    <stop offset="100%" stop-color="#C8E4F0"/>',
        '  </linearGradient>',
        '</defs>',
        '<rect width="2048" height="1024" fill="url(#sky)"/>',
    ]

    def cloud_cluster(cx: float, cy: float, s: float) -> str:
        puffs = [
            (-92, 22, 54), (-38, 12, 68), (28, 16, 62), (88, 26, 48),
            (-62, -16, 56), (4, -36, 74), (66, -12, 54),
        ]
        g = [f'<g transform="translate({cx:.1f},{cy:.1f}) scale({s:.2f})">']
        for dx, dy, r in puffs:
            g.append(f'<circle cx="{dx:.1f}" cy="{dy+14:.1f}" r="{r*1.03:.1f}" fill="#B4D2E8"/>')
        for dx, dy, r in puffs:
            g.append(f'<circle cx="{dx:.1f}" cy="{dy+3:.1f}" r="{r:.1f}" fill="#ECF4F9"/>')
        for dx, dy, r in puffs[2:]:
            g.append(f'<circle cx="{dx-4:.1f}" cy="{dy-7:.1f}" r="{r*0.84:.1f}" fill="#FFFBF0"/>')
        g.append('</g>')
        return "\n".join(g)

    for cx, cy, s in [
        (260, 415, 1.35), (680, 390, 1.1), (1024, 368, 1.55),
        (1410, 405, 1.25), (1790, 415, 1.35),
        (110, 470, 0.8), (1950, 470, 0.8), (850, 455, 0.95), (1205, 450, 0.95),
    ]:
        svg.append(cloud_cluster(cx, cy, s))

    svg.append('</svg>')
    render_svg("\n".join(svg), os.path.join(TEX_DIR, "ghibli_sky_clean.png"), 2048, 1024)


def build_cobble() -> None:
    # Seamless organic rounded Mediterranean sandstone cobbles (warm honey-bisque, low contrast, hand-inked)
    rng = random.Random(77)
    svg = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">',
        '<rect width="1024" height="1024" fill="#BA9E79"/>',
    ]
    rows, cols = 10, 8
    rh, cw = 1024 / rows, 1024 / cols
    palette = ["#E2CCA8", "#D9BF96", "#E7D4B4", "#D3B68B", "#DFC69F"]
    hilite = ["#EFE0C4", "#E8D3B0", "#F2E5CB", "#E2C9A2", "#ECE0C3"]
    for r in range(rows):
        offset = (cw * 0.5) if (r % 2 == 1) else 0.0
        for c in range(-1, cols + 1):
            wc = c % cols
            seed = r * 31 + wc * 17
            lrng = random.Random(seed)
            jx = lrng.uniform(-7.0, 7.0)
            jy = lrng.uniform(-5.0, 5.0)
            dw = lrng.uniform(-5.0, 6.0)
            dh = lrng.uniform(-4.0, 5.0)
            x = c * cw + offset + jx
            y = r * rh + jy
            idx = (r * 7 + wc * 3) % len(palette)
            col, hi = palette[idx], hilite[idx]
            pad = 4.8
            sx, sy = x + pad, y + pad
            sw, sh = cw - pad * 2 + dw, rh - pad * 2 + dh
            rx = lrng.uniform(16.0, 24.0)
            # Wrap-around horizontal copy if crossing 0 or 1024
            for wx in ([0.0, 1024.0] if sx < 0 else ([0.0, -1024.0] if sx + sw > 1024 else [0.0])):
                px = sx + wx
                svg.append(f'<rect x="{px:.1f}" y="{sy+3:.1f}" width="{sw:.1f}" height="{sh:.1f}" rx="{rx:.1f}" fill="#AE906B"/>')
                svg.append(f'<rect x="{px:.1f}" y="{sy:.1f}" width="{sw:.1f}" height="{sh:.1f}" rx="{rx:.1f}" fill="{col}" stroke="#876A4B" stroke-width="2.4"/>')
                svg.append(f'<ellipse cx="{px+sw*0.44:.1f}" cy="{sy+sh*0.34:.1f}" rx="{sw*0.32:.1f}" ry="{sh*0.18:.1f}" fill="{hi}" opacity="0.6"/>')
    svg.append('</svg>')
    render_svg("\n".join(svg), os.path.join(TEX_DIR, "ghibli_cobble_clean.png"), 1024, 1024)


def build_roof() -> None:
    svg = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">',
        '<rect width="1024" height="1024" fill="#9B442C"/>',
    ]
    rows, cols = 10, 12
    rh, cw = 1024 / rows, 1024 / cols
    tones = ["#C45E3E", "#D06B49", "#B65336", "#C96342"]
    for r in range(rows):
        y = r * rh
        off = (cw * 0.5) if (r % 2 == 1) else 0.0
        for c in range(-1, cols + 1):
            x = c * cw + off
            t = tones[(r * 5 + (c % cols) * 3) % len(tones)]
            svg.append(
                f'<path d="M {x:.1f},{y:.1f} L {x+cw:.1f},{y:.1f} L {x+cw:.1f},{y+rh-10:.1f} '
                f'Q {x+cw*0.5:.1f},{y+rh+12:.1f} {x:.1f},{y+rh-10:.1f} Z" '
                f'fill="{t}" stroke="{INK}" stroke-width="3.2"/>'
            )
            svg.append(
                f'<path d="M {x+10:.1f},{y+8:.1f} L {x+cw*0.42:.1f},{y+8:.1f} '
                f'L {x+cw*0.42:.1f},{y+rh-16:.1f} L {x+10:.1f},{y+rh-16:.1f} Z" '
                f'fill="#E48864" opacity="0.55"/>'
            )
    svg.append('</svg>')
    render_svg("\n".join(svg), os.path.join(TEX_DIR, "ghibli_roof_clean.png"), 1024, 1024)


def draw_window(x: float, y: float, w: float, h: float, shutter_col: str, shutter_hi: str, flower_col: str) -> str:
    g = ['<g>']
    g.append(f'<rect x="{x-4}" y="{y-4}" width="{w+8}" height="{h+8}" rx="4" fill="#63422D" stroke="{INK}" stroke-width="3"/>')
    g.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="2" fill="#825A3F" stroke="{INK}" stroke-width="3"/>')
    pw, ph = (w - 18) / 2, (h - 20) / 2
    for row in range(2):
        for col in range(2):
            px = x + 6 + col * (pw + 6)
            py = y + 6 + row * (ph + 6)
            g.append(f'<rect x="{px:.1f}" y="{py:.1f}" width="{pw:.1f}" height="{ph:.1f}" fill="#629DB9" stroke="{INK}" stroke-width="2.2"/>')
            g.append(f'<polygon points="{px+3},{py+3} {px+pw*0.65},{py+3} {px+3},{py+ph*0.7}" fill="#BCE0F1"/>')
    sw = w * 0.34
    for sx in [x - sw - 4, x + w + 4]:
        g.append(f'<rect x="{sx:.1f}" y="{y:.1f}" width="{sw:.1f}" height="{h:.1f}" rx="2" fill="{shutter_col}" stroke="{INK}" stroke-width="2.8"/>')
        g.append(f'<rect x="{sx+4:.1f}" y="{y+5:.1f}" width="{sw-8:.1f}" height="{h-10:.1f}" fill="{shutter_hi}" stroke="{INK}" stroke-width="1.8"/>')
        for ly in range(int(y + 14), int(y + h - 8), 11):
            g.append(f'<line x1="{sx+7:.1f}" y1="{ly}" x2="{sx+sw-7:.1f}" y2="{ly}" stroke="{INK}" stroke-width="2"/>')
    bx, by, bw, bh = x - 8, y + h - 2, w + 16, 22
    for lx in range(int(bx + 10), int(bx + bw - 6), 14):
        g.append(f'<circle cx="{lx}" cy="{by-4}" r="11" fill="#467E3B" stroke="{INK}" stroke-width="2"/>')
        g.append(f'<circle cx="{lx-2}" cy="{by-7}" r="7" fill="#6EAE52"/>')
    for fx in range(int(bx + 12), int(bx + bw - 8), 20):
        g.append(f'<circle cx="{fx}" cy="{by-8}" r="5.5" fill="{flower_col}" stroke="{INK}" stroke-width="1.6"/>')
    g.append(f'<rect x="{bx}" y="{by}" width="{bw}" height="{bh}" rx="3" fill="#92603B" stroke="{INK}" stroke-width="2.8"/>')
    g.append(f'<rect x="{bx+3}" y="{by+3}" width="{bw-6}" height="7" fill="#B27A50"/>')
    g.append('</g>')
    return "\n".join(g)


def build_facade(name: str, wall_top: str, wall_mid: str, wall_sh: str, shutter_col: str, shutter_hi: str, flower_col: str, mode: str) -> None:
    W, H = 1024, 1280
    rng = random.Random(hash(name) & 0xFFFF)
    svg = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}">',
        '<defs>',
        f'  <linearGradient id="plaster" x1="0" y1="0" x2="0" y2="1">',
        f'    <stop offset="0%" stop-color="{wall_top}"/>',
        f'    <stop offset="48%" stop-color="{wall_mid}"/>',
        f'    <stop offset="100%" stop-color="{wall_sh}"/>',
        '  </linearGradient>',
        '</defs>',
        f'<rect width="{W}" height="{H}" fill="url(#plaster)"/>',
        # Soft Ghibli plaster watercolor patches + subtle exposed brick cluster near base
        f'<ellipse cx="260" cy="480" rx="180" ry="70" fill="{wall_sh}" opacity="0.35"/>',
        f'<ellipse cx="760" cy="910" rx="200" ry="90" fill="{wall_top}" opacity="0.32"/>',
        # Crisp cast shadow under upper roof eave & under overhanging cumba bay
        f'<rect x="0" y="34" width="{W}" height="44" fill="#634B42" opacity="0.24"/>',
        f'<polygon points="0,616 {W},616 {W},705 0,682" fill="#5D4842" opacity="0.26"/>',
    ]
    # Exposed warm weathered bricks peeking out in 2 organic patches
    for px, py in [(815, 970), (75, 420)]:
        for r in range(3):
            for c in range(3):
                bx = px + c * 32 + (r % 2) * 14 + rng.randint(-2, 2)
                by = py + r * 16
                svg.append(f'<rect x="{bx}" y="{by}" width="26" height="11" rx="2" fill="#C77456" stroke="{INK}" stroke-width="1.6" opacity="0.72"/>')

    # Cut-stone plinth at bottom (y=1100..1280)
    svg.append(f'<rect x="0" y="1100" width="{W}" height="180" fill="#BFA88F" stroke="{INK}" stroke-width="3"/>')
    for sx in range(0, W, 128):
        svg.append(f'<rect x="{sx}" y="1100" width="128" height="90" fill="#CFB99E" stroke="{INK}" stroke-width="2.5"/>')
        svg.append(f'<rect x="{(sx+64)%W}" y="1190" width="128" height="90" fill="#C5B095" stroke="{INK}" stroke-width="2.5"/>')

    # Half-timber framing (rich walnut oak)
    for by in [18, 578, 608]:
        svg.append(f'<rect x="0" y="{by}" width="{W}" height="26" fill="#6D472D" stroke="{INK}" stroke-width="3.5"/>')
        svg.append(f'<rect x="0" y="{by+3}" width="{W}" height="8" fill="#8E6343"/>')
    for bx in [16, 498, 982]:
        svg.append(f'<rect x="{bx}" y="18" width="26" height="584" fill="#6D472D" stroke="{INK}" stroke-width="3.5"/>')
        svg.append(f'<rect x="{bx+4}" y="20" width="8" height="580" fill="#8E6343"/>')
    for x1, y1, x2, y2 in [(42, 578, 175, 420), (498, 578, 365, 420), (524, 578, 655, 420), (982, 578, 850, 420)]:
        svg.append(f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{INK}" stroke-width="24" stroke-linecap="round"/>')
        svg.append(f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="#7B5236" stroke-width="16" stroke-linecap="round"/>')
    for bx in [22, 976]:
        svg.append(f'<rect x="{bx}" y="608" width="26" height="492" fill="#6D472D" stroke="{INK}" stroke-width="3.5"/>')

    for wx in [145, 442, 740]:
        svg.append(draw_window(wx, 170, 140, 225, shutter_col, shutter_hi, flower_col))

    if mode == "door":
        dx, dy, dw, dh = 165, 760, 165, 340
        svg.append(f'<path d="M {dx-10},{dy+dh} L {dx-10},{dy+78} A {dw*0.56},{dw*0.56} 0 0 1 {dx+dw+10},{dy+78} L {dx+dw+10},{dy+dh} Z" fill="#C4AF97" stroke="{INK}" stroke-width="3.5"/>')
        svg.append(f'<path d="M {dx},{dy+dh} L {dx},{dy+82} A {dw*0.5},{dw*0.5} 0 0 1 {dx+dw},{dy+82} L {dx+dw},{dy+dh} Z" fill="#704328" stroke="{INK}" stroke-width="3"/>')
        svg.append(f'<path d="M {dx+12},{dy+78} A {dw*0.42},{dw*0.42} 0 0 1 {dx+dw-12},{dy+78} Z" fill="#78AEC7" stroke="{INK}" stroke-width="2.5"/>')
        svg.append(f'<rect x="{dx+18}" y="{dy+105}" width="{dw-36}" height="95" rx="4" fill="#8A5635" stroke="{INK}" stroke-width="2.5"/>')
        svg.append(f'<rect x="{dx+18}" y="{dy+218}" width="{dw-36}" height="98" rx="4" fill="#8A5635" stroke="{INK}" stroke-width="2.5"/>')
        svg.append(f'<circle cx="{dx+dw-28}" cy="{dy+210}" r="7" fill="#E6B957" stroke="{INK}" stroke-width="2"/>')
        svg.append(f'<rect x="358" y="810" width="28" height="42" rx="5" fill="#FFEFA8" stroke="{INK}" stroke-width="2.8"/>')
        svg.append(f'<polygon points="350,810 394,810 372,788" fill="#464E54" stroke="{INK}" stroke-width="2.5"/>')
        svg.append(draw_window(510, 745, 138, 215, shutter_col, shutter_hi, flower_col))
        svg.append(draw_window(775, 745, 128, 215, shutter_col, shutter_hi, flower_col))
    elif mode == "awning":
        svg.append(draw_window(130, 745, 138, 215, shutter_col, shutter_hi, flower_col))
        sx, sy, sw, sh = 350, 740, 560, 360
        svg.append(f'<rect x="{sx}" y="{sy}" width="{sw}" height="{sh}" fill="#4B3120" stroke="{INK}" stroke-width="3.5"/>')
        svg.append(f'<rect x="{sx+20}" y="{sy+96}" width="{sw-40}" height="14" fill="#845638" stroke="{INK}" stroke-width="2.5"/>')
        for jx in range(sx + 55, sx + sw - 60, 68):
            svg.append(f'<rect x="{jx}" y="{sy+54}" width="32" height="42" rx="6" fill="#E6CFA9" stroke="{INK}" stroke-width="2.2"/>')
        svg.append(f'<rect x="{sx+18}" y="{sy+206}" width="{sw-36}" height="154" fill="#8E5E3D" stroke="{INK}" stroke-width="3"/>')
        svg.append(f'<rect x="{sx+10}" y="{sy+194}" width="{sw-20}" height="18" rx="3" fill="#B0794F" stroke="{INK}" stroke-width="2.8"/>')
        for mx in [sx + 75, sx + 128, sx + 430]:
            svg.append(f'<rect x="{mx}" y="{sy+256}" width="38" height="96" rx="6" fill="#BEC7CE" stroke="{INK}" stroke-width="2.6"/>')
            svg.append(f'<rect x="{mx+5}" y="{sy+246}" width="28" height="14" rx="3" fill="#DCE3E8" stroke="{INK}" stroke-width="2.2"/>')
            svg.append(f'<rect x="{mx+7}" y="{sy+264}" width="10" height="80" fill="#E4EBEF" stroke="none"/>')
        ay, ah = 675, 110
        n_stripes = 10
        stw = (sw + 36) / n_stripes
        for i in range(n_stripes):
            ax = sx - 18 + i * stw
            scol = "#CD523A" if i % 2 == 0 else "#F4E8CC"
            svg.append(
                f'<path d="M {ax:.1f},{ay} L {ax+stw:.1f},{ay} L {ax+stw:.1f},{ay+ah} '
                f'A {stw*0.5:.1f},{stw*0.35:.1f} 0 0 1 {ax:.1f},{ay+ah} Z" '
                f'fill="{scol}" stroke="{INK}" stroke-width="2.5"/>'
            )
    else:
        svg.append(draw_window(155, 745, 138, 215, shutter_col, shutter_hi, flower_col))
        svg.append(draw_window(442, 745, 140, 215, shutter_col, shutter_hi, flower_col))
        svg.append(draw_window(740, 745, 138, 215, shutter_col, shutter_hi, flower_col))

    svg.append('</svg>')
    render_svg("\n".join(svg), os.path.join(TEX_DIR, f"{name}.png"), W, H)


def build_streetlamp() -> None:
    svg = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 768">',
        '<g stroke="#2B221D" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">',
        '  <path d="M 88,754 L 168,754 L 156,704 L 146,664 L 138,240 L 118,240 L 110,664 L 100,704 Z" fill="#3B4248"/>',
        '  <path d="M 118,240 L 126,240 L 120,664 L 110,664 Z" fill="#5B646D" stroke="none"/>',
        '  <rect x="92" y="734" width="72" height="20" rx="5" fill="#343A40"/>',
        '  <rect x="102" y="692" width="52" height="16" rx="6" fill="#4B535B"/>',
        '  <ellipse cx="128" cy="240" rx="22" ry="9" fill="#4B535B"/>',
        '  <path d="M 116,244 C 84,244 74,218 96,204 C 108,197 118,208 114,220" fill="none" stroke-width="5"/>',
        '  <path d="M 140,244 C 172,244 182,218 160,204 C 148,197 138,208 142,220" fill="none" stroke-width="5"/>',
        '  <polygon points="84,126 172,126 154,234 102,234" fill="#FFEAA7"/>',
        '  <polygon points="104,132 146,132 138,228 112,228" fill="#FFF7D4" stroke="none"/>',
        '  <line x1="128" y1="126" x2="128" y2="234" stroke-width="4.5"/>',
        '  <line x1="94" y1="180" x2="162" y2="180" stroke-width="3.5"/>',
        '  <path d="M 66,128 Q 128,82 190,128 Z" fill="#3B4248"/>',
        '  <path d="M 80,124 Q 112,98 128,96 L 128,124 Z" fill="#5D666F" stroke="none"/>',
        '  <circle cx="128" cy="84" r="9" fill="#D5A64A"/>',
        '  <line x1="128" y1="75" x2="128" y2="54" stroke-width="4"/>',
        '</g>',
        '</svg>',
    ]
    render_svg("\n".join(svg), os.path.join(TEX_DIR, "prop_lamp_clean.png"), 256, 768)


def build_bench() -> None:
    svg = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 384">',
        f'<g stroke="{INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">',
        '  <path d="M 102,208 L 94,322 M 388,180 L 382,276" fill="none" stroke="#363D44" stroke-width="11"/>',
        '  <path d="M 76,78 L 104,218 M 362,56 L 388,184" fill="none" stroke="#3E464E" stroke-width="10"/>',
        '  <polygon points="74,84 366,62 372,102 80,126" fill="#9E6339"/>',
        '  <polygon points="74,84 366,62 368,75 76,97" fill="#BF8152" stroke="none"/>',
        '  <polygon points="84,138 375,114 380,152 90,178" fill="#965B32"/>',
        '  <polygon points="84,138 375,114 377,127 86,151" fill="#B87A4B" stroke="none"/>',
        '  <polygon points="104,200 388,176 410,192 126,218" fill="#925830"/>',
        '  <polygon points="122,222 414,195 438,214 146,242" fill="#AB6C3E"/>',
        '  <polygon points="142,246 442,217 466,236 166,266" fill="#BE7D4D"/>',
        '  <path d="M 164,264 L 160,356 M 456,234 L 452,318" fill="none" stroke="#3E464E" stroke-width="11"/>',
        '  <path d="M 88,158 C 122,150 154,182 156,264" fill="none" stroke="#4D5760" stroke-width="10"/>',
        '  <path d="M 372,136 C 406,128 438,158 442,234" fill="none" stroke="#4D5760" stroke-width="10"/>',
        '</g>',
        '</svg>',
    ]
    render_svg("\n".join(svg), os.path.join(TEX_DIR, "prop_bench_clean.png"), 512, 384)


def build_potted_bushes() -> None:
    for fname, pot_main, pot_hi, pot_sh, flowers in [
        ("prop_pot_terra_clean.png", "#CC6742", "#DF815C", "#A4492C", ["#F45776", "#F7C950", "#FA869B", "#FCEBA8"]),
        ("prop_pot_blue_clean.png",  "#36729E", "#5291BF", "#245275", ["#FA6D87", "#FDEBA0", "#EE5470", "#F7CB62"]),
    ]:
        rng = random.Random(101 if "terra" in fname else 202)
        svg = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 448">']
        clusters = [
            (192, 165, 76), (126, 195, 62), (258, 195, 62),
            (148, 125, 56), (236, 128, 54), (192, 102, 58),
            (102, 232, 46), (282, 232, 46),
        ]
        for cx, cy, r in clusters:
            svg.append(f'<circle cx="{cx}" cy="{cy+8}" r="{r}" fill="#2E6431" stroke="{INK}" stroke-width="3.5"/>')
        for cx, cy, r in clusters:
            svg.append(f'<circle cx="{cx}" cy="{cy}" r="{r*0.92:.1f}" fill="#4A8E40"/>')
        for cx, cy, r in clusters[2:]:
            svg.append(f'<circle cx="{cx-6}" cy="{cy-9}" r="{r*0.64:.1f}" fill="#78B654"/>')
        for _ in range(18):
            fx, fy, fc = rng.randint(96, 288), rng.randint(76, 235), rng.choice(flowers)
            svg.append(f'<g transform="translate({fx},{fy})">')
            for a in range(0, 360, 72):
                px, py = math.cos(math.radians(a)) * 8.5, math.sin(math.radians(a)) * 8.5
                svg.append(f'<circle cx="{px:.1f}" cy="{py:.1f}" r="6.5" fill="{fc}" stroke="{INK}" stroke-width="1.6"/>')
            svg.append(f'<circle cx="0" cy="0" r="4.5" fill="#FBE06E" stroke="{INK}" stroke-width="1.3"/>')
            svg.append('</g>')
        svg.append(f'<polygon points="106,256 278,256 250,428 134,428" fill="{pot_main}" stroke="{INK}" stroke-width="4.5" stroke-linejoin="round"/>')
        svg.append(f'<polygon points="116,262 162,262 158,422 138,422" fill="{pot_hi}"/>')
        svg.append(f'<polygon points="236,262 272,262 246,422 214,422" fill="{pot_sh}"/>')
        svg.append(f'<rect x="92" y="236" width="200" height="32" rx="10" fill="{pot_main}" stroke="{INK}" stroke-width="4.5"/>')
        svg.append(f'<rect x="102" y="241" width="76" height="14" rx="6" fill="{pot_hi}"/>')
        svg.append('</svg>')
        render_svg("\n".join(svg), os.path.join(TEX_DIR, fname), 384, 448)


def build_vines_and_cypress() -> None:
    for fname, is_boug in [("prop_boug_clean.png", True), ("prop_vine_clean.png", False)]:
        rng = random.Random(303 if is_boug else 404)
        svg = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 512">']
        svg.append(f'<path d="M 192,16 C 140,120 245,210 175,350 C 145,410 185,460 170,492" fill="none" stroke="{INK}" stroke-width="10" stroke-linecap="round"/>')
        svg.append(f'<path d="M 192,16 C 140,120 245,210 175,350 C 145,410 185,460 170,492" fill="none" stroke="#6E4B32" stroke-width="5" stroke-linecap="round"/>')
        svg.append(f'<path d="M 185,60 C 260,150 280,250 230,375" fill="none" stroke="{INK}" stroke-width="8" stroke-linecap="round"/>')
        svg.append(f'<path d="M 165,85 C 90,170 85,270 120,380" fill="none" stroke="{INK}" stroke-width="8" stroke-linecap="round"/>')
        for i in range(44):
            t = i / 43.0
            lx = 192 + math.sin(i * 1.9) * (105 * (1.0 - t * 0.48))
            ly = 42 + t * 425 + rng.randint(-12, 12)
            rot = rng.randint(-55, 55)
            col = rng.choice(["#407F3A", "#539943", "#70B252"])
            svg.append(
                f'<path d="M 0,-18 C 14,-8 14,12 0,20 C -14,12 -14,-8 0,-18 Z" '
                f'transform="translate({lx:.1f},{ly:.1f}) rotate({rot}) scale(1.25)" '
                f'fill="{col}" stroke="{INK}" stroke-width="2.2"/>'
            )
        if is_boug:
            for i in range(30):
                t = i / 29.0
                fx = 192 + math.cos(i * 2.3) * (95 * (1.0 - t * 0.42))
                fy = 48 + t * 410 + rng.randint(-10, 10)
                col = rng.choice(["#EA5585", "#FA76A2", "#D1396B", "#FA95BA"])
                svg.append(
                    f'<g transform="translate({fx:.1f},{fy:.1f})">'
                    f'<circle cx="-7" cy="-4" r="9.5" fill="{col}" stroke="{INK}" stroke-width="2"/>'
                    f'<circle cx="7" cy="-4" r="9.5" fill="{col}" stroke="{INK}" stroke-width="2"/>'
                    f'<circle cx="0" cy="7" r="9.5" fill="{col}" stroke="{INK}" stroke-width="2"/>'
                    f'<circle cx="0" cy="0" r="3.5" fill="#FCEFB8"/></g>'
                )
        svg.append('</svg>')
        render_svg("\n".join(svg), os.path.join(TEX_DIR, fname), 384, 512)

    svg = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 768">']
    svg.append(f'<rect x="115" y="610" width="26" height="146" fill="#6F4B34" stroke="{INK}" stroke-width="4"/>')
    puffs = [
        (128, 72, 22, 46), (114, 152, 34, 54), (144, 174, 32, 50),
        (102, 268, 46, 66), (154, 286, 44, 62), (128, 376, 56, 78),
        (96, 472, 54, 72), (160, 482, 52, 68), (128, 564, 62, 74),
    ]
    for cx, cy, rx, ry in puffs:
        svg.append(f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="#2C5E35" stroke="{INK}" stroke-width="4"/>')
    for cx, cy, rx, ry in puffs:
        svg.append(f'<ellipse cx="{cx-4}" cy="{cy-6}" rx="{rx*0.86:.1f}" ry="{ry*0.86:.1f}" fill="#3F7D41"/>')
    for cx, cy, rx, ry in puffs[:7]:
        svg.append(f'<ellipse cx="{cx-9}" cy="{cy-14}" rx="{rx*0.52:.1f}" ry="{ry*0.56:.1f}" fill="#5F9E50"/>')
    svg.append('</svg>')
    render_svg("\n".join(svg), os.path.join(TEX_DIR, "prop_cypress_clean.png"), 256, 768)


def build_mosque_and_bosphorus() -> None:
    W, H = 1024, 640
    svg = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}">',
        '<defs>',
        '  <linearGradient id="limestone" x1="0" y1="0" x2="1" y2="0">',
        '    <stop offset="0%" stop-color="#F2E4C8"/>',
        '    <stop offset="65%" stop-color="#DFCEAD"/>',
        '    <stop offset="100%" stop-color="#C9B694"/>',
        '  </linearGradient>',
        '  <linearGradient id="dome" x1="0" y1="0" x2="1" y2="0">',
        '    <stop offset="0%" stop-color="#80B1D4"/>',
        '    <stop offset="55%" stop-color="#6194BE"/>',
        '    <stop offset="100%" stop-color="#48779F"/>',
        '  </linearGradient>',
        '</defs>',
    ]
    for mx in [188, 836]:
        svg.append(f'<polygon points="{mx-14},610 {mx+14},610 {mx+10},160 {mx-10},160" fill="url(#limestone)" stroke="{INK}" stroke-width="3"/>')
        for by, bw in [(248, 22), (345, 24)]:
            svg.append(f'<polygon points="{mx-bw},{by} {mx+bw},{by} {mx+14},{by+16} {mx-14},{by+16}" fill="#D6C4A1" stroke="{INK}" stroke-width="2.5"/>')
            svg.append(f'<rect x="{mx-bw}" y="{by-9}" width="{bw*2}" height="10" rx="2" fill="#EDE0C4" stroke="{INK}" stroke-width="2.5"/>')
        svg.append(f'<polygon points="{mx-12},160 {mx+12},160 {mx},56" fill="url(#dome)" stroke="{INK}" stroke-width="2.8"/>')
        svg.append(f'<line x1="{mx}" y1="56" x2="{mx}" y2="34" stroke="{INK}" stroke-width="3"/>')
        svg.append(f'<circle cx="{mx}" cy="40" r="4.5" fill="#E8BA4C" stroke="{INK}" stroke-width="1.8"/>')
    for dx in [335, 689]:
        svg.append(f'<path d="M {dx-82},412 A 82,66 0 0 1 {dx+82},412 Z" fill="url(#dome)" stroke="{INK}" stroke-width="3"/>')
    svg.append(f'<rect x="332" y="316" width="360" height="96" fill="url(#limestone)" stroke="{INK}" stroke-width="3"/>')
    svg.append(f'<rect x="322" y="310" width="380" height="14" rx="2" fill="#D6C4A1" stroke="{INK}" stroke-width="2.5"/>')
    for wx in range(366, 666, 46):
        svg.append(f'<path d="M {wx-10},388 L {wx-10},350 A 10,12 0 0 1 {wx+10},350 L {wx+10},388 Z" fill="#5D7C93" stroke="{INK}" stroke-width="2"/>')
    svg.append(f'<path d="M 358,312 A 154,126 0 0 1 666,312 Z" fill="url(#dome)" stroke="{INK}" stroke-width="3.5"/>')
    svg.append(f'<path d="M 384,306 A 132,110 0 0 1 495,196 A 110,108 0 0 0 434,306 Z" fill="#A5CEE8" opacity="0.72"/>')
    svg.append(f'<line x1="512" y1="186" x2="512" y2="146" stroke="{INK}" stroke-width="3.5"/>')
    svg.append(f'<circle cx="512" cy="158" r="6" fill="#E8BA4C" stroke="{INK}" stroke-width="2"/>')
    svg.append(f'<path d="M 505,142 A 9,9 0 1 0 519,142 A 7,7 0 1 1 505,142 Z" fill="#E8BA4C" stroke="{INK}" stroke-width="1.6"/>')
    svg.append(f'<rect x="234" y="410" width="556" height="205" fill="url(#limestone)" stroke="{INK}" stroke-width="3.5"/>')
    svg.append(f'<rect x="224" y="404" width="576" height="16" rx="2" fill="#D6C4A1" stroke="{INK}" stroke-width="2.5"/>')
    for wx in range(274, 760, 58):
        svg.append(f'<path d="M {wx-15},560 L {wx-15},474 A 15,20 0 0 1 {wx+15},474 L {wx+15},560 Z" fill="#5D7C93" stroke="{INK}" stroke-width="2.5"/>')
    svg.append('</svg>')
    render_svg("\n".join(svg), os.path.join(TEX_DIR, "prop_mosque_vista.png"), W, H)

    svg = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 256">',
        '<path d="M 0,104 Q 180,68 380,94 Q 580,115 780,74 Q 910,60 1024,84 L 1024,132 L 0,132 Z" fill="#9CBFD2" opacity="0.72"/>',
        '<rect x="0" y="122" width="1024" height="134" fill="#4692B4"/>',
        '<rect x="0" y="122" width="1024" height="32" fill="#68B1CE"/>',
    ]
    for wx, wy, ww in [(80,148,54),(240,168,72),(420,144,64),(620,174,80),(820,152,66),(920,185,50)]:
        svg.append(f'<rect x="{wx}" y="{wy}" width="{ww}" height="6" rx="3" fill="#B6E1F0" opacity="0.72"/>')
    svg.append(f'<polygon points="690,148 754,148 742,166 702,166" fill="#9E623A" stroke="{INK}" stroke-width="2.4"/>')
    svg.append(f'<line x1="720" y1="148" x2="720" y2="96" stroke="{INK}" stroke-width="2.8"/>')
    svg.append(f'<polygon points="722,98 750,140 722,140" fill="#F8EED8" stroke="{INK}" stroke-width="2.2"/>')
    svg.append('</svg>')
    render_svg("\n".join(svg), os.path.join(TEX_DIR, "prop_bosphorus_vista.png"), 1024, 256)


def main() -> None:
    build_sky()
    build_cobble()
    build_roof()
    # Warm, rich Ghibli mid-tones (zero chalky blowout under sunlight!)
    build_facade("facade_peach_clean", "#ECAB88", "#E19A77", "#CE8563", "#5089B0", "#6EA8CE", "#EA5D7E", "door")
    build_facade("facade_cream_clean", "#F2DFB8", "#E8CF9F", "#D5B886", "#457E65", "#609D82", "#EE6F88", "awning")
    build_facade("facade_blue_clean",  "#B6D5E6", "#9EC2D8", "#84ABC3", "#BC7840", "#D5925A", "#EE6A86", "door")
    build_facade("facade_sage_clean",  "#C4D6B9", "#AEC5A2", "#94AE88", "#54829A", "#72A2BA", "#EA6E88", "plain")
    build_streetlamp()
    build_bench()
    build_potted_bushes()
    build_vines_and_cypress()
    build_mosque_and_bosphorus()
    print("Warm Ghibli vector assets built.")


if __name__ == "__main__":
    main()
