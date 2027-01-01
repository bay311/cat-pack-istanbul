import * as THREE from 'three';

export type BreedId = 'ragdoll' | 'maine_coon' | 'turkish_van' | 'tuxedo' | 'calico';

export interface BreedConfig {
  id: BreedId;
  name: string;
  subtitle: string;
  trait: string;
  bodyColor: number;
  pointColor: number;
  bellyColor: number;
  eyeLeftColor: number;
  eyeRightColor: number;
  noseColor: number;
  scale: number;
  speedMultiplier: number;
  jumpMultiplier: number;
  pounceRadius: number;
  fluffy: boolean;
  isVanPattern?: boolean;
  isCalico?: boolean;
}

export interface CatParts {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  tail: THREE.Group;
  tailSegments: THREE.Group[];
  legFL: THREE.Group;
  legFR: THREE.Group;
  legBL: THREE.Group;
  legBR: THREE.Group;
  mouthSlot: THREE.Group;
  ring: THREE.Mesh;
}

export interface CatEntity {
  id: string;
  name: string;
  breed: BreedConfig;
  isPlayer: boolean;
  parts: CatParts;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  rotationY: number;
  onGround: boolean;
  animTime: number;
  pounceCooldown: number;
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
  mesh: THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  alive: boolean;
  wanderAngle: number;
  wanderTimer: number;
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
