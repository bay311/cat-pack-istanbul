#!/usr/bin/env python3
"""Prepare CC0 Stage 2 3D assets & Ghibli cat coat textures for Claws of Istanbul."""
import json
import os
import shutil
import struct
import numpy as np
from PIL import Image, ImageFilter

GODOT_DIR = "/home/antigravity/cat-pack-istanbul/godot"
OUT_V2 = os.path.join(GODOT_DIR, "assets/models_v2")
M2M_FOX = "/tmp/m2m_repo/static/assets/fox"
QUAT_GLB = "/tmp/quat_showcase/public/glb"
SCRATCH = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/dcbb61e9-759d-4492-9d02-f3a7918f1405/scratch"


def read_glb(path):
    with open(path, "rb") as f:
        data = f.read()
    magic, ver, length = struct.unpack("<III", data[:12])
    assert magic == 0x46546C67, f"Not GLB: {path}"
    c_len, c_type = struct.unpack("<II", data[12:20])
    gltf = json.loads(data[20 : 20 + c_len].decode("utf-8"))
    b_off = 20 + c_len
    b_len, b_type = struct.unpack("<II", data[b_off : b_off + 8])
    bin_bytes = bytearray(data[b_off + 8 : b_off + 8 + b_len])
    return gltf, bin_bytes


def write_glb(path, gltf, bin_bytes):
    # Pad JSON with spaces to 4 bytes
    j_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(j_bytes) % 4 != 0:
        j_bytes += b" "
    # Pad BIN with 0x00 to 4 bytes
    b_out = bytearray(bin_bytes)
    while len(b_out) % 4 != 0:
        b_out.append(0)
    gltf_fixed = json.loads(j_bytes.decode("utf-8"))
    gltf_fixed["buffers"][0]["byteLength"] = len(b_out)
    j_bytes = json.dumps(gltf_fixed, separators=(",", ":")).encode("utf-8")
    while len(j_bytes) % 4 != 0:
        j_bytes += b" "

    total_len = 12 + 8 + len(j_bytes) + 8 + len(b_out)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total_len))
        f.write(struct.pack("<II", len(j_bytes), 0x4E4F534A))
        f.write(j_bytes)
        f.write(struct.pack("<II", len(b_out), 0x004E4942))
        f.write(b_out)


def merge_cat_animations():
    base_path = os.path.join(M2M_FOX, "variations/cat.glb")
    g, bin_data = read_glb(base_path)
    # Pad base bin_data to 4-byte boundary
    while len(bin_data) % 4 != 0:
        bin_data.append(0)

    node_by_name = {}
    for idx, n in enumerate(g.get("nodes", [])):
        if "name" in n:
            node_by_name[n["name"]] = idx

    clip_files = [
        ("Idle", "idle.glb"),
        ("IdleAlert", "idle-alert.glb"),
        ("Walk", "walk.glb"),
        ("Trot", "trot.glb"),
        ("Run", "run.glb"),
        ("Jump", "jump.glb"),
        ("Fall", "fall.glb"),
        ("Bite", "bite.glb"),
        ("Bark", "bark.glb"),
        ("Sit", "sit.glb"),
        ("PlayBow", "play-bow.glb"),
        ("Sneak", "sneak.glb"),
    ]

    g["animations"] = []
    for clip_name, fname in clip_files:
        ap = os.path.join("/tmp/m2m_uncomp", fname)
        ag, abin = read_glb(ap)
        if not ag.get("animations"):
            continue
        src_anim = ag["animations"][0]
        src_nodes = ag["nodes"]
        accessor_remap = {}

        bv_remap = {}

        def copy_bv(src_bv_idx):
            if src_bv_idx in bv_remap:
                return bv_remap[src_bv_idx]
            bv = dict(ag["bufferViews"][src_bv_idx])
            off = bv.get("byteOffset", 0)
            blen = bv["byteLength"]
            raw = abin[off : off + blen]
            while len(bin_data) % 4 != 0:
                bin_data.append(0)
            new_off = len(bin_data)
            bin_data.extend(raw)
            new_bv = {"buffer": 0, "byteOffset": new_off, "byteLength": blen}
            if "byteStride" in bv:
                new_bv["byteStride"] = bv["byteStride"]
            new_bv_idx = len(g["bufferViews"])
            g["bufferViews"].append(new_bv)
            bv_remap[src_bv_idx] = new_bv_idx
            return new_bv_idx

        def copy_accessor(src_acc_idx):
            if src_acc_idx in accessor_remap:
                return accessor_remap[src_acc_idx]
            acc = dict(ag["accessors"][src_acc_idx])
            acc["bufferView"] = copy_bv(acc["bufferView"])
            new_acc_idx = len(g["accessors"])
            g["accessors"].append(acc)
            accessor_remap[src_acc_idx] = new_acc_idx
            return new_acc_idx

        new_samplers = []
        for s in src_anim["samplers"]:
            ns = dict(s)
            ns["input"] = copy_accessor(s["input"])
            ns["output"] = copy_accessor(s["output"])
            new_samplers.append(ns)

        new_channels = []
        for c in src_anim["channels"]:
            nc = dict(c)
            tgt = dict(c["target"])
            src_node_name = src_nodes[tgt["node"]].get("name")
            if src_node_name not in node_by_name:
                continue
            tgt["node"] = node_by_name[src_node_name]
            nc["target"] = tgt
            new_channels.append(nc)

        g["animations"].append({
            "name": clip_name,
            "samplers": new_samplers,
            "channels": new_channels,
        })

    out_cat = os.path.join(OUT_V2, "cat/cat_animated.glb")
    write_glb(out_cat, g, bin_data)
    print(f"Built {out_cat} with {len(g['animations'])} clips ({os.path.getsize(out_cat)//1024} KB)")
    return g, read_glb(base_path)[1]


def get_acc(g, b, idx):
    acc = g["accessors"][idx]
    bv = g["bufferViews"][acc["bufferView"]]
    off = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    cnt = acc["count"]
    tmap = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
    dt = {5126: np.float32, 5123: np.uint16, 5121: np.uint8, 5125: np.uint32}[acc["componentType"]]
    n = tmap[acc["type"]]
    esz = n * np.dtype(dt).itemsize
    stride = bv.get("byteStride", esz)
    if stride == esz:
        return np.frombuffer(b[off : off + cnt * esz], dtype=dt).reshape(cnt, n)
    arr = np.zeros((cnt, n), dtype=dt)
    for i in range(cnt):
        arr[i] = np.frombuffer(b[off + i * stride : off + i * stride + esz], dtype=dt)
    return arr


def rasterize_3d_fields(g, b, size=512):
    """Rasterize 3D (x, y, z) coordinates onto UV grid (size x size) using barycentric interpolation."""
    prim = g["meshes"][0]["primitives"][0]
    pos = get_acc(g, b, prim["attributes"]["POSITION"])
    uv = get_acc(g, b, prim["attributes"]["TEXCOORD_0"])
    idx = get_acc(g, b, prim["indices"]).flatten()

    px_x = np.zeros((size, size), dtype=np.float32)
    px_y = np.zeros((size, size), dtype=np.float32)
    px_z = np.zeros((size, size), dtype=np.float32)
    covered = np.zeros((size, size), dtype=bool)

    u_px = uv[:, 0] * (size - 1)
    v_px = uv[:, 1] * (size - 1)

    for t in range(0, len(idx), 3):
        i0, i1, i2 = int(idx[t]), int(idx[t + 1]), int(idx[t + 2])
        x0, y0 = u_px[i0], v_px[i0]
        x1, y1 = u_px[i1], v_px[i1]
        x2, y2 = u_px[i2], v_px[i2]
        minx = max(0, int(np.floor(min(x0, x1, x2))) - 1)
        maxx = min(size - 1, int(np.ceil(max(x0, x1, x2))) + 1)
        miny = max(0, int(np.floor(min(y0, y1, y2))) - 1)
        maxy = min(size - 1, int(np.ceil(max(y0, y1, y2))) + 1)
        denom = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        if abs(denom) < 1e-6:
            continue
        gx, gy = np.meshgrid(np.arange(minx, maxx + 1), np.arange(miny, maxy + 1))
        w0 = ((y1 - y2) * (gx - x2) + (x2 - x1) * (gy - y2)) / denom
        w1 = ((y2 - y0) * (gx - x2) + (x0 - x2) * (gy - y2)) / denom
        w2 = 1.0 - w0 - w1
        inside = (w0 >= -0.05) & (w1 >= -0.05) & (w2 >= -0.05)
        if not np.any(inside):
            continue
        p0, p1, p2 = pos[i0], pos[i1], pos[i2]
        px_x[miny : maxy + 1, minx : maxx + 1][inside] = w0[inside] * p0[0] + w1[inside] * p1[0] + w2[inside] * p2[0]
        px_y[miny : maxy + 1, minx : maxx + 1][inside] = w0[inside] * p0[1] + w1[inside] * p1[1] + w2[inside] * p2[1]
        px_z[miny : maxy + 1, minx : maxx + 1][inside] = w0[inside] * p0[2] + w1[inside] * p1[2] + w2[inside] * p2[2]
        covered[miny : maxy + 1, minx : maxx + 1][inside] = True

    return px_x, px_y, px_z, covered


def smoothstep(edge0, edge1, x):
    t = np.clip((x - edge0) / (edge1 - edge0 + 1e-6), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def build_cat_coats(g, b):
    base_tex_path = os.path.join(SCRATCH, "carrot_texture.png")
    orig = np.array(Image.open(base_tex_path).convert("RGB"), dtype=np.float32) / 255.0
    H, W, _ = orig.shape
    px_x, px_y, px_z, covered = rasterize_3d_fields(g, b, W)

    # Extract subtle tabby stripe factor from original hand-painted ginger coat
    luma = 0.299 * orig[:, :, 0] + 0.587 * orig[:, :, 1] + 0.114 * orig[:, :, 2]
    stripe = np.clip((luma - 0.56) * 2.5, -0.35, 0.35)

    # Preserve non-fur details (actual eyeball ellipse, mouth/tongue, teeth, nose, inner ears)
    yy, xx = np.mgrid[0:H, 0:W]
    # Tight ellipse covering eyeball + dark lash outline around (134, 57)
    eyeball_ell = (((xx - 134.0) / 28.0) ** 2 + ((yy - 56.0) / 23.0) ** 2) <= 1.0
    eye_mask = eyeball_ell
    # Mouth/tongue/teeth: strictly upper-middle region (y<=165) and pinkish/white (not orange fur)
    is_pink_white_mouth = ((orig[:, :, 2] > orig[:, :, 0] * 0.72) & (orig[:, :, 0] > 0.50)) | (luma > 0.86)
    mouth_mask = (xx >= 166) & (xx <= 278) & (yy >= 28) & (yy <= 165) & is_pink_white_mouth
    # Nose: dark/brownish nose tip
    nose_mask = (xx >= 178) & (xx <= 214) & (yy >= 126) & (yy <= 160) & (luma < 0.55)
    # Inner ear (bottom-right brown triangle): x=[384..504], y=[286..406]
    inner_ear_mask = (xx >= 386) & (xx <= 500) & (yy >= 290) & (yy <= 404) & (luma < 0.52)

    keep_detail = eye_mask | mouth_mask | nose_mask | inner_ear_mask

    # Smooth 3D anatomical point masks:
    # Cat faces +Z (max Z ~ 1.72), tail extends to -Z (-2.91), paws near Y < 0.35, ears Y > 1.72
    m_ears = smoothstep(1.66, 1.88, px_y) * smoothstep(0.45, 0.78, px_z)
    m_face_mask = smoothstep(1.18, 1.48, px_z) * smoothstep(1.18, 1.40, px_y) * (1.0 - smoothstep(0.48, 0.78, np.abs(px_x)))
    m_paws = 1.0 - smoothstep(0.22, 0.56, px_y)
    m_tail = 1.0 - smoothstep(-1.95, -1.15, px_z)
    m_chest_belly = smoothstep(0.60, 1.08, px_z) * (1.0 - smoothstep(0.95, 1.42, px_y)) * (1.0 - smoothstep(0.28, 0.58, np.abs(px_x)))
    m_forehead = smoothstep(0.65, 1.20, px_z) * smoothstep(1.52, 1.82, px_y)

    coat_dir = os.path.join(OUT_V2, "cat")
    os.makedirs(coat_dir, exist_ok=True)

    def finalize_and_save(rgb_arr, eye_color, inner_ear_tint, fname):
        out = rgb_arr.copy()
        # Keep nose & mouth intact
        out[mouth_mask | nose_mask] = orig[mouth_mask | nose_mask]
        # Recolor inner ear gently
        if inner_ear_tint is not None:
            ie = orig[inner_ear_mask]
            ie_lum = 0.3 * ie[:, 0] + 0.5 * ie[:, 1] + 0.2 * ie[:, 2]
            out[inner_ear_mask] = np.clip(ie_lum[:, None] * np.array(inner_ear_tint)[None, :] * 1.45, 0, 1)
        else:
            out[inner_ear_mask] = orig[inner_ear_mask]

        # Eyes: preserve bright white sclera & dark pupil, tint iris!
        eye_orig = orig[eye_mask]
        eye_r, eye_g, eye_b = eye_orig[:, 0], eye_orig[:, 1], eye_orig[:, 2]
        is_iris = (eye_r < 0.82) & (eye_r > 0.22) & ((eye_r - eye_b) > 0.08)
        eye_new = eye_orig.copy()
        if eye_color is not None:
            eye_new[is_iris] = np.clip(np.array(eye_color)[None, :] * (0.65 + 0.6 * eye_orig[is_iris, 0:1]), 0, 1)
        out[eye_mask] = eye_new

        # Gentle fur micro-shading from original texture
        fur_shade = np.clip(0.92 + 0.16 * stripe, 0.82, 1.08)[:, :, None]
        fur_area = covered & (~keep_detail)
        out[fur_area] = np.clip(out[fur_area] * fur_shade[fur_area], 0, 1)
        # Background outside islands -> warm base mean so mipmap edges never bleed black
        bg_col = np.median(out[fur_area], axis=0)
        out[~covered] = bg_col

        img = Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8), "RGB")
        # Dilate a hair or soft pass only at uncovered seams
        p = os.path.join(coat_dir, fname)
        img.save(p)
        print("Saved coat:", p)

    # 1. Ragdoll: Warm cream coat + seal-chocolate points (ears, mask, paws, tail) + sapphire eyes
    cream = np.array([0.96, 0.92, 0.85], dtype=np.float32)
    seal = np.array([0.36, 0.27, 0.22], dtype=np.float32)
    point_w = np.clip(np.maximum.reduce([m_ears, m_face_mask * 0.78, m_paws * 0.85, m_tail]), 0.0, 1.0)[:, :, None]
    ragdoll_rgb = cream * (1.0 - point_w) + seal * point_w
    finalize_and_save(ragdoll_rgb, [0.24, 0.60, 0.96], [0.85, 0.66, 0.62], "coat_ragdoll.png")

    # 2. Ginger Maine Coon: Enrich original warm ginger stripes + fluffy cream chest ruff + amber-green eyes
    ginger_base = np.clip(orig * np.array([1.06, 0.92, 0.74])[None, None, :], 0, 1)
    ruff_col = np.array([0.98, 0.91, 0.79], dtype=np.float32)
    ruff_w = np.clip(m_chest_belly * 0.82 + m_paws * 0.35, 0.0, 1.0)[:, :, None]
    mainecoon_rgb = ginger_base * (1.0 - ruff_w) + ruff_col * ruff_w
    finalize_and_save(mainecoon_rgb, [0.42, 0.82, 0.36], [0.82, 0.58, 0.45], "coat_mainecoon.png")

    # 3. Turkish Van: Snow-white body + warm auburn/chestnut ear caps & ringed tail + sky-blue eye
    snow = np.array([0.98, 0.96, 0.93], dtype=np.float32)
    auburn = np.array([0.82, 0.41, 0.20], dtype=np.float32)
    ring_wave = 0.5 + 0.5 * np.sin(px_z * 14.0)
    van_w = np.clip(np.maximum(m_ears * 0.95 + m_forehead * 0.45, m_tail * (0.65 + 0.35 * ring_wave)), 0.0, 1.0)[:, :, None]
    van_rgb = snow * (1.0 - van_w) + auburn * van_w
    finalize_and_save(van_rgb, [0.28, 0.72, 0.95], [0.95, 0.72, 0.72], "coat_turkishvan.png")

    # 4. Calico (Pack recruit): Porcelain white + warm orange & charcoal patches
    patch_a = smoothstep(0.15, 0.45, np.sin(px_x * 4.5 + px_z * 2.2) * np.cos(px_y * 3.8))
    patch_b = smoothstep(0.25, 0.55, np.cos(px_x * 3.8 - px_z * 2.8) * np.sin(px_y * 4.2 + 1.0))
    charcoal = np.array([0.22, 0.19, 0.20], dtype=np.float32)
    calico_rgb = snow.copy()[None, None, :] * np.ones((H, W, 1), dtype=np.float32)
    calico_rgb = calico_rgb * (1.0 - patch_a[:, :, None]) + auburn * patch_a[:, :, None]
    w_b = np.maximum(patch_b, m_tail * 0.7)[:, :, None]
    calico_rgb = calico_rgb * (1.0 - w_b) + charcoal * w_b
    finalize_and_save(calico_rgb, [0.46, 0.80, 0.35], [0.90, 0.68, 0.66], "coat_calico.png")

    # 5. Tuxedo (Pack recruit): Sleek ink-black coat + white chest bib, muzzle, paws
    ink = np.array([0.19, 0.20, 0.25], dtype=np.float32)
    bib_w = np.clip(np.maximum.reduce([m_chest_belly, m_paws * 0.92, smoothstep(1.32, 1.56, px_z) * (1.0 - smoothstep(1.22, 1.48, px_y))]), 0.0, 1.0)[:, :, None]
    tuxedo_rgb = ink * (1.0 - bib_w) + snow * bib_w
    finalize_and_save(tuxedo_rgb, [0.48, 0.88, 0.42], [0.65, 0.52, 0.54], "coat_tuxedo.png")


def copy_curated_props():
    copies = [
        # Buildings (Quaternius Medieval Village + Buildings Pack 3)
        (f"{QUAT_GLB}/medieval_village_pack/House_1.glb", "buildings/House_1.glb"),
        (f"{QUAT_GLB}/medieval_village_pack/House_2.glb", "buildings/House_2.glb"),
        (f"{QUAT_GLB}/medieval_village_pack/House_3.glb", "buildings/House_3.glb"),
        (f"{QUAT_GLB}/medieval_village_pack/House_4.glb", "buildings/House_4.glb"),
        (f"{QUAT_GLB}/medieval_village_pack/Inn.glb", "buildings/Inn.glb"),
        (f"{QUAT_GLB}/medieval_village_pack/Bell_Tower.glb", "buildings/Bell_Tower.glb"),
        (f"{QUAT_GLB}/medieval_village_pack/MarketStand_1.glb", "buildings/MarketStand_1.glb"),
        (f"{QUAT_GLB}/medieval_village_pack/MarketStand_2.glb", "buildings/MarketStand_2.glb"),
        (f"{QUAT_GLB}/medieval_village_pack/Well.glb", "buildings/Well.glb"),
        (f"{QUAT_GLB}/medieval_village_pack/Bench_1.glb", "buildings/Bench_1.glb"),
        (f"{QUAT_GLB}/medieval_village_pack/Bench_2.glb", "buildings/Bench_2.glb"),
        (f"{QUAT_GLB}/medieval_village_pack/Barrel.glb", "buildings/Barrel.glb"),
        (f"{QUAT_GLB}/medieval_village_pack/Crate.glb", "buildings/Crate.glb"),
        (f"{QUAT_GLB}/medieval_village_pack/Fence.glb", "buildings/Fence.glb"),
        (f"{QUAT_GLB}/medieval_village_pack/Stairs.glb", "buildings/Stairs.glb"),
        (f"{QUAT_GLB}/buildings_pack_3/2Story_Balcony_Mat.glb", "buildings/2Story_Balcony_Mat.glb"),
        (f"{QUAT_GLB}/buildings_pack_3/2Story_GableRoof_Mat.glb", "buildings/2Story_GableRoof_Mat.glb"),
        (f"{QUAT_GLB}/buildings_pack_3/3Story_Balcony_Mat.glb", "buildings/3Story_Balcony_Mat.glb"),
        (f"{QUAT_GLB}/buildings_pack_3/3Story_Slim_Mat.glb", "buildings/3Story_Slim_Mat.glb"),
        (f"{QUAT_GLB}/buildings_pack_3/1Story_RoundRoof_Mat.glb", "buildings/1Story_RoundRoof_Mat.glb"),
        # Nature (Quaternius Simple Nature Pack)
        (f"{QUAT_GLB}/simple_nature_pack/Tree1.glb", "nature/Tree1.glb"),
        (f"{QUAT_GLB}/simple_nature_pack/Tree2.glb", "nature/Tree2.glb"),
        (f"{QUAT_GLB}/simple_nature_pack/Tree3.glb", "nature/Tree3.glb"),
        (f"{QUAT_GLB}/simple_nature_pack/Tree4.glb", "nature/Tree4.glb"),
        (f"{QUAT_GLB}/simple_nature_pack/Bush1.glb", "nature/Bush1.glb"),
        (f"{QUAT_GLB}/simple_nature_pack/Bush2.glb", "nature/Bush2.glb"),
        (f"{QUAT_GLB}/simple_nature_pack/Bush3.glb", "nature/Bush3.glb"),
        (f"{QUAT_GLB}/simple_nature_pack/Grass1.glb", "nature/Grass1.glb"),
        (f"{QUAT_GLB}/simple_nature_pack/Rock1.glb", "nature/Rock1.glb"),
        (f"{QUAT_GLB}/simple_nature_pack/Rock2.glb", "nature/Rock2.glb"),
        # Waterfront, Characters & Mission Props
        (f"{QUAT_GLB}/ships_pack/Boat.glb", "props/Boat.glb"),
        (f"{QUAT_GLB}/ships_pack/BoatWSail.glb", "props/BoatWSail.glb"),
        (f"{QUAT_GLB}/fish_pack/Fish1.glb", "props/Fish1.glb"),
        (f"{QUAT_GLB}/rpg_items_pack/FishBone.glb", "props/FishBone.glb"),
        (f"{QUAT_GLB}/street_pack/Streetlight_Single.glb", "props/Streetlight_Single.glb"),
        ("/tmp/kaykit_chars/addons/kaykit_character_pack_adventures/Characters/gltf/Rogue.glb", "props/Milkman.glb"),
        ("/tmp/kaykit_med/addons/kaykit_medieval_hexagon_pack/Assets/gltf/decoration/props/bucket_water.gltf", "props/bucket_water.gltf"),
        ("/tmp/kaykit_med/addons/kaykit_medieval_hexagon_pack/Assets/gltf/decoration/props/bucket_water.bin", "props/bucket_water.bin"),
        ("/tmp/kaykit_med/addons/kaykit_medieval_hexagon_pack/Assets/gltf/decoration/props/hexagons_medieval.png", "props/hexagons_medieval.png"),
        ("/tmp/pet_mouse.glb", "props/pet_mouse.glb"),
    ]
    for src, rel in copies:
        dst = os.path.join(OUT_V2, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copy2(src, dst)
    print(f"Copied {len(copies)} curated CC0 files into {OUT_V2}")


if __name__ == "__main__":
    g, b = merge_cat_animations()
    build_cat_coats(g, b)
    copy_curated_props()
