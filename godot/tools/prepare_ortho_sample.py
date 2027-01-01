#!/usr/bin/env python3
"""Stage clean Kayquer CC0 isometric models, lightweight Low-Poly Cat GLB, and soft Ghibli cobble."""
import json
import os
import shutil
import struct
import numpy as np
from PIL import Image

GODOT_DIR = "/home/antigravity/cat-pack-istanbul/godot"
OUT_V3 = os.path.join(GODOT_DIR, "assets/models_v3")
KB_DIR = "/tmp/kayquer_buildings/models"
KC_DIR = "/tmp/kayquer_city/models"


def build_clean_lowpoly_cat():
    """Strip bloated 2048x2048 AI textures from low_poly_cat.glb and emit clean lightweight GLB."""
    src = "/tmp/low_poly_cat.glb"
    with open(src, "rb") as f:
        data = f.read()
    cl, _ = struct.unpack("<II", data[12:20])
    g = json.loads(data[20 : 20 + cl].decode("utf-8"))
    bo = 20 + cl
    bl, _ = struct.unpack("<II", data[bo : bo + 8])
    b = data[bo + 8 : bo + 8 + bl]

    # Keep only geometry bufferViews (0..3); drop image bufferViews (4..6)
    keep_bvs = [bv for idx, bv in enumerate(g["bufferViews"]) if idx < 4]
    new_bin = bytearray()
    for bv in keep_bvs:
        off = bv.get("byteOffset", 0)
        ln = bv["byteLength"]
        while len(new_bin) % 4 != 0:
            new_bin.append(0)
        new_off = len(new_bin)
        new_bin.extend(b[off : off + ln])
        bv["byteOffset"] = new_off
    while len(new_bin) % 4 != 0:
        new_bin.append(0)

    g["bufferViews"] = keep_bvs
    g.pop("images", None)
    g.pop("textures", None)
    g.pop("samplers", None)
    g["materials"] = [{
        "name": "CatMat",
        "pbrMetallicRoughness": {
            "baseColorFactor": [0.92, 0.90, 0.88, 1.0],
            "metallicFactor": 0.0,
            "roughnessFactor": 0.88,
        },
    }]
    g["buffers"] = [{"byteLength": len(new_bin)}]

    j_bytes = json.dumps(g, separators=(",", ":")).encode("utf-8")
    while len(j_bytes) % 4 != 0:
        j_bytes += b" "

    out = os.path.join(OUT_V3, "cat/low_poly_cat.glb")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    total = 12 + 8 + len(j_bytes) + 8 + len(new_bin)
    with open(out, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total))
        f.write(struct.pack("<II", len(j_bytes), 0x4E4F534A))
        f.write(j_bytes)
        f.write(struct.pack("<II", len(new_bin), 0x004E4942))
        f.write(new_bin)
    print(f"Cleaned low_poly_cat.glb -> {os.path.getsize(out)//1024} KB")


def build_soft_cobble():
    src = os.path.join(GODOT_DIR, "assets/textures/ghibli_cobble_clean.png")
    arr = np.array(Image.open(src).convert("RGB"), dtype=np.float32)
    mean = arr.mean(axis=(0, 1), keepdims=True)
    soft = np.clip((arr - mean) * 0.28 + np.array([[[214.0, 200.0, 178.0]]]), 0, 255).astype(np.uint8)
    out = os.path.join(GODOT_DIR, "assets/textures/cobble_soft.png")
    Image.fromarray(soft, "RGB").save(out)
    print("Saved soft cobble:", out)


def copy_kayquer_assets():
    copies = [
        (f"{KB_DIR}/residencial/sobrados_geminados.glb", "buildings/sobrados_geminados.glb"),
        (f"{KB_DIR}/residencial/casa_colonial_esquina.glb", "buildings/casa_colonial_esquina.glb"),
        (f"{KB_DIR}/residencial/casa_sobrado.glb", "buildings/casa_sobrado.glb"),
        (f"{KB_DIR}/residencial/casa_dois_andares.glb", "buildings/casa_dois_andares.glb"),
        (f"{KB_DIR}/residencial/casa_alpendre.glb", "buildings/casa_alpendre.glb"),
        (f"{KB_DIR}/residencial/sobrado_comercio.glb", "buildings/sobrado_comercio.glb"),
        (f"{KB_DIR}/comercial/padaria_toldo.glb", "buildings/padaria_toldo.glb"),
        (f"{KB_DIR}/comercial/galpao_feira.glb", "buildings/galpao_feira.glb"),
        (f"{KB_DIR}/verde/arvore_pequena.glb", "nature/arvore_pequena.glb"),
        (f"{KB_DIR}/verde/arvore_ipe.glb", "nature/arvore_ipe.glb"),
        (f"{KB_DIR}/verde/jardineira.glb", "nature/jardineira.glb"),
        (f"{KC_DIR}/comercial/feira_livre.glb", "props/feira_livre.glb"),
        (f"{KC_DIR}/comercial/restaurante.glb", "buildings/restaurante.glb"),
        (f"{KC_DIR}/comercial/loja_esquina.glb", "buildings/loja_esquina.glb"),
        (f"{KC_DIR}/residencial/casas_geminadas.glb", "buildings/casas_geminadas.glb"),
        (f"{KC_DIR}/residencial/casa_encosta.glb", "buildings/casa_encosta.glb"),
        (f"{KC_DIR}/beira_rio/barco_pesca.glb", "props/barco_pesca.glb"),
        (f"{KC_DIR}/beira_rio/canoa.glb", "props/canoa.glb"),
        (f"{KC_DIR}/beira_rio/trapiche.glb", "props/trapiche.glb"),
        (f"{KC_DIR}/mobiliario/banco_praca.glb", "props/banco_praca.glb"),
        (f"{KC_DIR}/mobiliario/vaso_planta.glb", "props/vaso_planta.glb"),
        (f"{KC_DIR}/mobiliario/poste_luz.glb", "props/poste_luz.glb"),
    ]
    for src, rel in copies:
        dst = os.path.join(OUT_V3, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copy2(src, dst)
    print(f"Copied {len(copies)} Kayquer CC0 models into {OUT_V3}")


if __name__ == "__main__":
    build_clean_lowpoly_cat()
    build_soft_cobble()
    copy_kayquer_assets()
