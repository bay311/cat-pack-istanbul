import * as THREE from 'three';

export type BreedId = 'ragdoll' | 'maine_coon' | 'turkish_van' | 'tuxedo' | 'calico';

export type AnimaCatKey =
  | 'siamese-cat'
  | 'norwegian-forest-cat'
  | 'persian-cat'
  | 'white-cat'
  | 'calico-cat'
  | 'black-cat';

export interface BreedConfig {
  id: BreedId;
  animaKey: AnimaCatKey;
  name: string;
  subtitle: string;
  trait: string;
  tintHex?: number;
  scale: number;
  speedMultiplier: number;
  jumpMultiplier: number;
  pounceRadius: number;
}

export interface CatEntity {
  id: string;
  name: string;
  breed: BreedConfig;
  isPlayer: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  group: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  motion: any;
  ring: THREE.Mesh;
  carriedMesh: THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  rotationY: number; // 0 = +Z, PI/2 = +X
  onGround: boolean;
  jumpElapsed: number;
  jumpDuration: number;
  pounceCooldown: number;
  pounceAnimTimer: number;
  carryingItem: 'bell' | 'fish' | null;
}

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
  isWall?: boolean;
}

export interface MouseEntity {
  id: number;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  alive: boolean;
  wanderAngle: number;
  wanderTimer: number;
  phase: number;
}

export interface MissionProgress {
  miceCleared: number;
  miceTotal: number;
  miceDone: boolean;
  hasBell: boolean;
  milkmanDone: boolean;
  hasFish: boolean;
  recruitDone: boolean;
}
