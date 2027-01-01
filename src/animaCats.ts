import * as THREE from 'three';
import {
  makeAnimalGroup,
  makeAnimalMotion,
  makeAnimalView,
  makeSurface,
} from '../vendor/animajs/src/index.js';
import { loadAnimalPack } from '../vendor/animajs/src/loader.js';
import { BreedConfig, BreedId } from './types';
import { getGhibliToonGradient } from './toon';

export interface AnimaPackBundle {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  cats: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  barnCats: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  farmSmall: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  view: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  getCatModel: (breed: BreedConfig) => any;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Repaints vertex colors (COLOR_0) on cloned BufferGeometry so each breed
 * matches its authentic fur pattern and Studio Ghibli sunlit palette.
 */
function paintCatGeometry(geo: THREE.BufferGeometry, breedId: BreedId): THREE.BufferGeometry {
  const cloned = geo.clone();
  const posAttr = cloned.getAttribute('position');
  const colAttr = cloned.getAttribute('color');
  if (!posAttr || !colAttr) return cloned;

  const count = posAttr.count;
  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i); // +X = nose/front, -X = tail tip
    const y = posAttr.getY(i); // +Y = top of head/back, -Y = paws
    const z = posAttr.getZ(i); // lateral

    let r = colAttr.getX(i);
    let g = colAttr.getY(i);
    let b = colAttr.getZ(i);
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;

    // Detect eyes / nose (keep dark pupils & pink nose crisp, brighten Ragdoll eyes to sapphire)
    // Tight eye region around socket vertices so cheek/neck fur is never tinted
    const isEyeRegion =
      x > 0.16 &&
      x < 0.22 &&
      y > 0.005 &&
      y < 0.036 &&
      Math.abs(z) > 0.017 &&
      Math.abs(z) < 0.038;
    const isDarkIrisOrPupil = luma < 0.24;
    const ao = 0.85 + 0.15 * clamp01((y + 0.14) / 0.22);

    if (breedId === 'ragdoll') {
      if (isEyeRegion && isDarkIrisOrPupil) {
        if (luma > 0.06) {
          r = 0.18;
          g = 0.58;
          b = 0.95;
        }
      } else {
        // Fluffy Cream base + warm caramel points on mask, ears, tail, and lower paws
        const maskFactor = smoothstep(0.12, 0.19, x) * smoothstep(-0.06, 0.02, y);
        const earFactor = smoothstep(0.06, 0.12, x) * smoothstep(0.035, 0.075, y);
        const tailFactor = smoothstep(-0.16, -0.27, x);
        const pawFactor = smoothstep(-0.08, -0.145, y);
        const point = Math.max(maskFactor, earFactor, tailFactor, pawFactor * 0.85);

        const creamR = 0.97, creamG = 0.91, creamB = 0.79;
        const pointR = 0.45, pointG = 0.30, pointB = 0.21;
        const shade = (0.82 + 0.2 * clamp01(luma * 1.4)) * ao;
        r = (creamR * (1 - point) + pointR * point) * shade;
        g = (creamG * (1 - point) + pointG * point) * shade;
        b = (creamB * (1 - point) + pointB * point) * shade;
      }
    } else if (breedId === 'maine_coon') {
      if (isEyeRegion && isDarkIrisOrPupil) {
        if (luma > 0.06) {
          r = 0.94;
          g = 0.65;
          b = 0.12;
        }
      } else {
        const isLightFur = luma > 0.52;
        if (isLightFur) {
          r = Math.min(1, (luma * 1.16 + 0.08) * ao);
          g = Math.min(1, (luma * 1.0 + 0.04) * ao);
          b = Math.min(1, luma * 0.8 * ao);
        } else {
          const t = clamp01(luma / 0.52);
          r = (0.40 + t * 0.54) * ao;
          g = (0.14 + t * 0.36) * ao;
          b = (0.04 + t * 0.12) * ao;
        }
      }
    } else if (breedId === 'turkish_van') {
      if (isEyeRegion && isDarkIrisOrPupil) {
        if (luma > 0.06) {
          // Heterochromia! One sky blue, one golden amber
          if (z > 0) {
            r = 0.18; g = 0.62; b = 0.96;
          } else {
            r = 0.95; g = 0.66; b = 0.12;
          }
        }
      } else {
        // Warm snow-white coat with auburn head cap/ears & fluffy auburn tail + subtle Ghibli volume
        const headPatch = smoothstep(0.08, 0.14, x) * smoothstep(0.032, 0.068, y) * smoothstep(0.006, 0.024, Math.abs(z));
        const tailPatch = smoothstep(-0.15, -0.24, x);
        const auburn = Math.max(headPatch, tailPatch);

        const wR = 0.96, wG = 0.94, wB = 0.90;
        const aR = 0.80, aG = 0.31, aB = 0.12;
        r = (wR * (1 - auburn) + aR * auburn) * ao;
        g = (wG * (1 - auburn) + aG * auburn) * ao;
        b = (wB * (1 - auburn) + aB * auburn) * ao;
      }
    } else {
      r = Math.min(1, r * 1.12 * ao);
      g = Math.min(1, g * 1.12 * ao);
      b = Math.min(1, b * 1.12 * ao);
    }

    colAttr.setXYZ(i, clamp01(r), clamp01(g), clamp01(b));
  }
  colAttr.needsUpdate = true;
  return cloned;
}

export async function loadAnimaPacks(): Promise<AnimaPackBundle> {
  const [cats, barnCats, farmSmall] = await Promise.all([
    loadAnimalPack('./anima/', 'cats'),
    loadAnimalPack('./anima/', 'barnCats'),
    loadAnimalPack('./anima/', 'farmSmall'),
  ]);

  const view = makeAnimalView({ maxDistance: 120, nearSpans: 18 });
  const grad = getGhibliToonGradient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const modelCache = new Map<string, any>();

  function getCatModel(breed: BreedConfig) {
    if (modelCache.has(breed.id)) return modelCache.get(breed.id);

    const base = cats.get(breed.animaKey) || barnCats.get(breed.animaKey);
    if (!base) {
      throw new Error(`Missing animaJS cat model: ${breed.animaKey}`);
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const styleParts = (parts: any[]) =>
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      parts.map((p: any) => {
        const paintedGeo = paintCatGeometry(p.geo, breed.id);
        const toonMat = new THREE.MeshToonMaterial({
          color: 0xffffff,
          vertexColors: true,
          gradientMap: grad,
        });
        return { ...p, geo: paintedGeo, mat: toonMat };
      });

    const styled = {
      ...base,
      parts: styleParts(base.parts),
      distant: base.distant ? { ...base.distant, parts: styleParts(base.distant.parts) } : undefined,
    };
    modelCache.set(breed.id, styled);
    return styled;
  }

  return { cats, barnCats, farmSmall, view, getCatModel };
}

export interface AnimatedCatHandle {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  group: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  motion: any;
  updatePose: (params: {
    seconds: number;
    x: number;
    y: number;
    z: number;
    vx: number;
    vz: number;
    rotationY: number;
    onGround: boolean;
    jumpPhase: number;
    pounceActive: boolean;
    sitIdle?: boolean;
    scale: number;
  }) => void;
  dispose: () => void;
}

export function createAnimatedCat(
  scene: THREE.Scene,
  bundle: AnimaPackBundle,
  breed: BreedConfig
): AnimatedCatHandle {
  const model = bundle.getCatModel(breed);
  const group = makeAnimalGroup(scene, model, 1);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const part of group.parts as any[]) {
    if (!part.coarse && part.mesh) {
      part.mesh.castShadow = true;
      part.mesh.receiveShadow = true;
    }
  }

  let curX = 0;
  let curY = 0;
  let curZ = 0;
  let curVx = 0;
  let curVz = 0;
  let curTime = 0;

  const ground = makeSurface({
    height: () => curY,
  });

  const motion = makeAnimalMotion({
    model,
    ground,
    path: (t: number, out: THREE.Vector2) => {
      const dt = Math.max(-0.25, Math.min(0.25, t - curTime));
      out.set(curX + curVx * dt, curZ + curVz * dt);
    },
  });

  return {
    group,
    motion,
    updatePose: ({
      seconds,
      x,
      y,
      z,
      vx,
      vz,
      rotationY,
      onGround,
      jumpPhase,
      pounceActive,
      sitIdle,
      scale,
    }) => {
      curTime = seconds;
      curX = x;
      curY = y;
      curZ = z;
      curVx = vx;
      curVz = vz;

      const speed = Math.hypot(vx, vz);
      let gait: 'idle' | 'sit' | 'walk' | 'trot' | 'run' | 'jump' | 'pounce' = sitIdle ? 'sit' : 'idle';
      if (!onGround) {
        gait = pounceActive ? 'pounce' : 'jump';
      } else if (pounceActive) {
        gait = 'pounce';
      } else if (speed > 4.0) {
        gait = 'run';
      } else if (speed > 1.7) {
        gait = 'trot';
      } else if (speed > 0.22) {
        gait = 'walk';
      }

      const heading = Math.atan2(Math.cos(rotationY), Math.sin(rotationY));

      const pose = motion({
        seconds,
        gait,
        heading,
        strideWeight: speed > 0.22 ? Math.min(1, speed / 2.2) : 0,
        jumpPhase: !onGround ? Math.max(0.05, Math.min(0.95, jumpPhase)) : undefined,
        actionTime: seconds,
      });

      if (pose) {
        pose.position.x = x;
        pose.position.z = z;
        pose.position.y -= pose.rise ?? 0;
        pose.scale = scale;
        group.reset(bundle.view);
        group.place(pose);
        group.finish();
      }
    },
    dispose: () => {
      group.dispose();
    },
  };
}
