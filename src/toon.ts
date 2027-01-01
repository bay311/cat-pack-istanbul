import * as THREE from 'three';

let cachedGradientMap: THREE.DataTexture | null = null;

/**
 * 4-band warm painterly toon ramp inspired by Studio Ghibli anime shading.
 * Avoids harsh digital black shadows in favor of warm sunlit midtones.
 */
export function getToonGradientMap(): THREE.DataTexture {
  if (cachedGradientMap) return cachedGradientMap;
  const data = new Uint8Array([
    132, 118, 108, 255, // soft warm shadow
    176, 166, 152, 255, // painterly mid-shadow
    220, 214, 200, 255, // warm midtone
    255, 252, 244, 255, // sunlit cream highlight
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedGradientMap = tex;
  return tex;
}

export function createToonMaterial(params: {
  color?: number;
  map?: THREE.Texture;
  emissive?: number;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
}): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color: params.color ?? 0xffffff,
    map: params.map,
    gradientMap: getToonGradientMap(),
    emissive: params.emissive !== undefined ? new THREE.Color(params.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: params.emissiveIntensity ?? 0,
    transparent: params.transparent ?? false,
    opacity: params.opacity ?? 1,
  });
}

const inkMaterialCache = new Map<number, THREE.MeshBasicMaterial>();

/**
 * Adds a delicate brown-ink inverted hull outline to a mesh (classic anime/Ghibli lineart look).
 */
export function addInkOutline(mesh: THREE.Mesh, thickness = 1.045, inkColor = 0x3b2616): THREE.Mesh {
  let mat = inkMaterialCache.get(inkColor);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({
      color: inkColor,
      side: THREE.BackSide,
    });
    inkMaterialCache.set(inkColor, mat);
  }
  const outline = new THREE.Mesh(mesh.geometry, mat);
  outline.scale.setScalar(thickness);
  outline.castShadow = false;
  outline.receiveShadow = false;
  mesh.add(outline);
  return outline;
}
