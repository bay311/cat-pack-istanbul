import * as THREE from 'three';
import {
  makeAnimalGroup,
  makeAnimalMotion,
  makeAnimalView,
  makeSurface,
} from '../vendor/animajs/src/index.js';
import { loadAnimalPack } from '../vendor/animajs/src/loader.js';
import { BreedConfig } from './types';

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

export async function loadAnimaPacks(): Promise<AnimaPackBundle> {
  const [cats, barnCats, farmSmall] = await Promise.all([
    loadAnimalPack('./anima/', 'cats'),
    loadAnimalPack('./anima/', 'barnCats'),
    loadAnimalPack('./anima/', 'farmSmall'),
  ]);

  const view = makeAnimalView({ maxDistance: 90, nearSpans: 14 });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const modelCache = new Map<string, any>();

  function getCatModel(breed: BreedConfig) {
    const cacheKey = `${breed.animaKey}:${breed.tintHex ?? 0xffffff}`;
    if (modelCache.has(cacheKey)) return modelCache.get(cacheKey);

    const base = cats.get(breed.animaKey) || barnCats.get(breed.animaKey);
    if (!base) {
      throw new Error(`Missing animaJS cat model: ${breed.animaKey}`);
    }

    if (!breed.tintHex || breed.tintHex === 0xffffff) {
      modelCache.set(cacheKey, base);
      return base;
    }

    // Clone parts with tinted material so other breeds remain unaffected
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const clonedParts = base.parts.map((p: any) => {
      const mat = p.mat.clone();
      if (mat.color) mat.color.multiply(new THREE.Color(breed.tintHex!));
      return { ...p, mat };
    });

    const styled = {
      ...base,
      parts: clonedParts,
      distant: base.distant
        ? {
            ...base.distant,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            parts: base.distant.parts.map((p: any) => {
              const mat = p.mat.clone();
              if (mat.color) mat.color.multiply(new THREE.Color(breed.tintHex!));
              return { ...p, mat };
            }),
          }
        : undefined,
    };
    modelCache.set(cacheKey, styled);
    return styled;
  }

  return { cats, barnCats, farmSmall, view, getCatModel };
}

export interface AnimatedCatHandle {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  group: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  motion: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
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

  // Enable real-time shadow casting on detailed near SkinnedMesh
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
      } else if (speed > 4.2) {
        gait = 'run';
      } else if (speed > 1.8) {
        gait = 'trot';
      } else if (speed > 0.25) {
        gait = 'walk';
      }

      // Convert Three.js rotationY (0 = +Z, PI/2 = +X) to animaJS heading (0 = +X, PI/2 = +Z)
      const heading = Math.atan2(Math.cos(rotationY), Math.sin(rotationY));

      const pose = motion({
        seconds,
        gait,
        heading,
        strideWeight: speed > 0.25 ? Math.min(1, speed / 2.2) : 0,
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
