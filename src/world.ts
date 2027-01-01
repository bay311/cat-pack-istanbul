import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ColliderBox, MouseEntity } from './types';
import { AnimaPackBundle, AnimatedCatHandle, createAnimatedCat } from './animaCats';
import { BREEDS } from './breeds';
import { makeAnimalGroup, makeAnimalMotion, makeSurface } from '../vendor/animajs/src/index.js';

export interface WorldObjects {
  colliders: ColliderBox[];
  mice: MouseEntity[];
  updateMiceVisuals: (seconds: number) => void;
  bellMesh: THREE.Group;
  fishMesh: THREE.Group;
  scentTrailGroup: THREE.Group;
  milkmanPos: THREE.Vector3;
  milkmanMarker: THREE.Mesh;
  strayCatPos: THREE.Vector3;
  strayCatHandle: AnimatedCatHandle;
  strayCatVisible: boolean;
  strayMarker: THREE.Mesh;
  waterMesh: THREE.Mesh;
  boatGroup: THREE.Group;
  cloudsGroup: THREE.Group;
  lampLights: THREE.PointLight[];
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  sunDisc: THREE.Mesh;
  stars: THREE.Points;
  updateDayNight: (t: number) => void;
}

function createCobbleTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = 512;
  b.height = 512;
  const bCtx = b.getContext('2d')!;

  ctx.fillStyle = '#8b775f';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#222';
  bCtx.fillRect(0, 0, 512, 512);

  const colors = ['#c9b59a', '#bda689', '#d2c0a5', '#b09a7d', '#c5b093'];
  for (let y = 0; y < 512; y += 32) {
    const offset = (y / 32) % 2 === 0 ? 0 : 16;
    for (let x = -16; x < 512; x += 32) {
      ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
      ctx.strokeStyle = '#6c5a46';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x + offset + 2, y + 2, 28, 28, 6);
      ctx.fill();
      ctx.stroke();

      bCtx.fillStyle = `rgb(${165 + Math.random() * 55},${165 + Math.random() * 55},${165 + Math.random() * 55})`;
      bCtx.beginPath();
      bCtx.roundRect(x + offset + 2, y + 2, 28, 28, 6);
      bCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(16, 16);
  map.colorSpace = THREE.SRGBColorSpace;

  const bump = new THREE.CanvasTexture(b);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(16, 16);

  return { map, bump };
}

function normalizeModel(
  root: THREE.Object3D,
  targetHeight: number,
  targetByMaxAxis = false
): THREE.Group {
  const wrapper = new THREE.Group();
  const clone = root.clone(true);
  clone.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const refDim = targetByMaxAxis ? Math.max(size.x, size.y, size.z) : size.y;
  const s = refDim > 0.001 ? targetHeight / refDim : 1;

  clone.scale.setScalar(s);
  clone.position.set(-center.x * s, -box.min.y * s, -center.z * s);
  wrapper.add(clone);
  return wrapper;
}

export async function buildIstanbulWorld(
  scene: THREE.Scene,
  animaBundle: AnimaPackBundle
): Promise<WorldObjects> {
  const colliders: ColliderBox[] = [];
  const lampLights: THREE.PointLight[] = [];

  // Load all Istanbul GLB models in parallel
  const loader = new GLTFLoader();
  const modelFiles = {
    ottomanHouse: './models/ottoman_house.glb',
    villageHouse: './models/turkish_village_house.glb',
    marketStall: './models/market_stall.glb',
    fountain: './models/fountain.glb',
    fishingBoat: './models/fishing_boat.glb',
    cypress: './models/cypress.glb',
    streetLamp: './models/street_lamp.glb',
    crate: './models/wooden_crate.glb',
  };

  const entries = await Promise.all(
    Object.entries(modelFiles).map(async ([key, url]) => {
      const gltf = await loader.loadAsync(url);
      return [key, gltf.scene] as const;
    })
  );
  const rawModels = Object.fromEntries(entries) as Record<keyof typeof modelFiles, THREE.Group>;

  // Lighting (Warm sunlit Studio Ghibli atmosphere)
  const hemiLight = new THREE.HemisphereLight(0xfff1d0, 0x6b5b4b, 1.0);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff0cc, 1.9);
  sunLight.position.set(18, 28, 12);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 85;
  const d = 30;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  scene.add(sunLight);

  // Sun Disc & Fluffy Clouds
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 20, 20),
    new THREE.MeshBasicMaterial({ color: 0xfff3b0 })
  );
  scene.add(sunDisc);

  const cloudsGroup = new THREE.Group();
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xfffaf0, transparent: true, opacity: 0.9 });
  [
    [-28, 11, -34, 1.35],
    [4, 13, -40, 1.65],
    [30, 10, -30, 1.25],
    [-14, 14, 38, 1.45],
    [26, 12, 32, 1.2],
  ].forEach(([cx, cy, cz, sc]) => {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    cg.scale.setScalar(sc);
    const p1 = new THREE.Mesh(new THREE.SphereGeometry(3.2, 12, 10), cloudMat);
    const p2 = new THREE.Mesh(new THREE.SphereGeometry(2.5, 12, 10), cloudMat);
    p2.position.set(2.8, -0.5, 0);
    const p3 = new THREE.Mesh(new THREE.SphereGeometry(2.3, 12, 10), cloudMat);
    p3.position.set(-2.6, -0.6, 0.3);
    cg.add(p1, p2, p3);
    cloudsGroup.add(cg);
  });
  scene.add(cloudsGroup);

  // Stars
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(300 * 3);
  for (let i = 0; i < 300; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.44;
    const r = 70;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 8;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xfff8dc, size: 0.45, transparent: true, opacity: 0 });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // Cobblestone Ground
  const cobble = createCobbleTextures();
  const groundMat = new THREE.MeshStandardMaterial({
    map: cobble.map,
    bumpMap: cobble.bump,
    bumpScale: 0.06,
    roughness: 0.88,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(54, 54), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Bosphorus Sea (East side x > 21)
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x168aad,
    roughness: 0.18,
    metalness: 0.35,
  });
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(56, 96), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(49, -0.25, 0);
  scene.add(waterMesh);

  // Quay Wall & Wooden Pier
  const quayMat = new THREE.MeshStandardMaterial({ color: 0xb8a992, roughness: 0.85 });
  const quay = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 54), quayMat);
  quay.position.set(21.5, 0.1, 0);
  quay.receiveShadow = true;
  scene.add(quay);

  const pierMat = new THREE.MeshStandardMaterial({ color: 0x7c4a24, roughness: 0.85 });
  const pier = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.3, 4.4), pierMat);
  pier.position.set(24.5, 0.15, -1);
  pier.castShadow = true;
  pier.receiveShadow = true;
  scene.add(pier);
  colliders.push({ minX: 21.4, maxX: 27.6, minZ: -3.2, maxZ: 1.2, minY: 0, maxY: 0.3 });

  // Real Fishing Boat GLB moored beside Pier
  const boatGroup = normalizeModel(rawModels.fishingBoat, 5.8, true);
  boatGroup.position.set(28.5, -0.15, 5.5);
  boatGroup.rotation.y = 0.25;
  scene.add(boatGroup);

  // Fish Crate at end of Pier
  const fishCrate = normalizeModel(rawModels.crate, 0.72);
  fishCrate.position.set(26.2, 0.3, -1);
  scene.add(fishCrate);
  colliders.push({ minX: 25.8, maxX: 26.6, minZ: -1.4, maxZ: -0.6, minY: 0.3, maxY: 1.0 });

  const fishMesh = new THREE.Group();
  const fishBody = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.11, 0.32, 6, 10),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.45, roughness: 0.3 })
  );
  fishBody.rotation.z = Math.PI / 2;
  fishMesh.add(fishBody);
  const fishTail = new THREE.Mesh(
    new THREE.ConeGeometry(0.1, 0.14, 3),
    new THREE.MeshStandardMaterial({ color: 0x0284c7 })
  );
  fishTail.rotation.z = -Math.PI / 2;
  fishTail.position.x = -0.22;
  fishMesh.add(fishTail);
  fishMesh.position.set(26.2, 1.18, -1);
  scene.add(fishMesh);

  // Place Real Ottoman & Turkish Houses
  const placeHouse = (
    raw: THREE.Group,
    height: number,
    x: number,
    z: number,
    rotY: number
  ) => {
    const h = normalizeModel(raw, height);
    h.position.set(x, 0, z);
    h.rotation.y = rotY;
    scene.add(h);

    const box = new THREE.Box3().setFromObject(h);
    colliders.push({
      minX: box.min.x + 0.35,
      maxX: box.max.x - 0.35,
      minZ: box.min.z + 0.35,
      maxZ: box.max.z - 0.35,
      minY: 0,
      maxY: box.max.y,
      isWall: true,
    });
  };

  placeHouse(rawModels.ottomanHouse, 8.4, -18.5, -14.5, Math.PI / 4);
  placeHouse(rawModels.ottomanHouse, 8.0, -7.5, 19.5, Math.PI);
  placeHouse(rawModels.ottomanHouse, 7.6, 8.5, 19.5, Math.PI);
  placeHouse(rawModels.villageHouse, 6.8, -17.5, 12.0, Math.PI / 2);

  // Galata Tower Silhouette Backdrop
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 3.0, 19, 16),
    new THREE.MeshStandardMaterial({ color: 0xc8b89f, roughness: 0.9 })
  );
  tower.position.set(-22.5, 9.5, -1.5);
  tower.castShadow = true;
  scene.add(tower);
  const towerRoof = new THREE.Mesh(
    new THREE.ConeGeometry(3.2, 4.6, 16),
    new THREE.MeshStandardMaterial({ color: 0x3b4d63, roughness: 0.7 })
  );
  towerRoof.position.set(-22.5, 21.2, -1.5);
  scene.add(towerRoof);
  colliders.push({ minX: -25.2, maxX: -19.8, minZ: -4.2, maxZ: 1.2, minY: 0, maxY: 19, isWall: true });

  // Cypress Trees around Square
  [
    [-4.5, -13.5],
    [-13.5, -3.5],
    [14.5, 13.5],
    [0.5, 15.0],
  ].forEach(([tx, tz]) => {
    const cy = normalizeModel(rawModels.cypress, 5.2);
    cy.position.set(tx, 0, tz);
    scene.add(cy);
  });

  // Real Market Stall GLB for Milkman Mehmet (-10, -8)
  const stall = normalizeModel(rawModels.marketStall, 3.0);
  stall.position.set(-10, 0, -8);
  scene.add(stall);
  colliders.push({ minX: -11.4, maxX: -8.6, minZ: -9.1, maxZ: -6.9, minY: 0, maxY: 1.2 });

  // Milk Jugs on Stall Counter
  const jugMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.35, roughness: 0.25 });
  [-0.6, -0.15, 0.5].forEach((jx) => {
    const jug = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.42, 10), jugMat);
    jug.position.set(-10 + jx, 1.15, -7.8);
    scene.add(jug);
  });

  // Milkman Mehmet NPC
  const mehmet = new THREE.Group();
  mehmet.position.set(-10, 0, -9.2);
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.38, 1.05, 10),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc })
  );
  torso.position.y = 0.95;
  mehmet.add(torso);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xe5b899 })
  );
  head.position.y = 1.68;
  mehmet.add(head);
  const fez = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.17, 0.18, 10),
    new THREE.MeshStandardMaterial({ color: 0x991b1b })
  );
  fez.position.y = 1.92;
  mehmet.add(fez);
  scene.add(mehmet);

  const milkmanPos = new THREE.Vector3(-10, 0, -6.2);
  const milkmanMarker = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  milkmanMarker.position.set(-10, 2.45, -9.2);
  scene.add(milkmanMarker);

  // Climbable Crate Steps & Balcony Platform beside Turkish Village House (-13.2, 11.5)
  const addCrateStep = (x: number, y: number, z: number, size: number) => {
    const c = normalizeModel(rawModels.crate, size);
    c.position.set(x, y, z);
    scene.add(c);
    const half = size * 0.55;
    colliders.push({
      minX: x - half,
      maxX: x + half,
      minZ: z - half,
      maxZ: z + half,
      minY: y,
      maxY: y + size,
    });
  };
  addCrateStep(-12.2, 0, 5.4, 0.75);
  addCrateStep(-12.6, 0, 7.2, 1.35);
  addCrateStep(-13.0, 0, 9.1, 1.95);

  const balconyDeck = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 0.25, 2.8),
    pierMat
  );
  balconyDeck.position.set(-13.2, 2.45, 11.6);
  balconyDeck.castShadow = true;
  balconyDeck.receiveShadow = true;
  scene.add(balconyDeck);
  colliders.push({
    minX: -15.0,
    maxX: -11.4,
    minZ: 10.2,
    maxZ: 13.0,
    minY: 2.3,
    maxY: 2.58,
  });

  // Silver Bell on Balcony
  const bellMesh = new THREE.Group();
  const bellBody = new THREE.Mesh(
    new THREE.ConeGeometry(0.2, 0.32, 14),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 })
  );
  bellMesh.add(bellBody);
  bellMesh.position.set(-13.2, 3.05, 11.6);
  scene.add(bellMesh);

  // Golden Scent Trail
  const scentTrailGroup = new THREE.Group();
  [
    new THREE.Vector3(-10, 0.45, -4.8),
    new THREE.Vector3(-11.0, 0.45, -1.0),
    new THREE.Vector3(-11.8, 0.55, 2.5),
    new THREE.Vector3(-12.2, 1.0, 5.4),
    new THREE.Vector3(-12.6, 1.65, 7.2),
    new THREE.Vector3(-13.0, 2.25, 9.1),
    new THREE.Vector3(-13.2, 2.85, 11.2),
  ].forEach((p) => {
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.85 })
    );
    orb.position.copy(p);
    scentTrailGroup.add(orb);
  });
  scentTrailGroup.visible = false;
  scene.add(scentTrailGroup);

  // Basement Courtyard ("Подвал") with stone masonry texture
  const cellarMat = new THREE.MeshStandardMaterial({
    map: cobble.map,
    bumpMap: cobble.bump,
    bumpScale: 0.05,
    color: 0xa89984,
    roughness: 0.92,
  });
  const cellarFloor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), cellarMat);
  cellarFloor.rotation.x = -Math.PI / 2;
  cellarFloor.position.set(10, 0.02, -16);
  cellarFloor.receiveShadow = true;
  scene.add(cellarFloor);

  const addWall = (x: number, z: number, w: number, h: number, d: number) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cellarMat);
    wall.position.set(x, h / 2, z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    scene.add(wall);
    colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      minY: 0,
      maxY: h,
      isWall: true,
    });
  };
  addWall(10, -22, 12.6, 3.0, 0.8);
  addWall(4, -16, 0.8, 3.0, 12);
  addWall(16, -16, 0.8, 3.0, 12);
  addWall(6.2, -10, 4.4, 3.0, 0.8);
  addWall(13.8, -10, 4.4, 3.0, 0.8);

  const cellarLight = new THREE.PointLight(0xf97316, 2.8, 16);
  cellarLight.position.set(10, 2.6, -16);
  scene.add(cellarLight);

  // 6 Real Animated House Mice from animaJS!
  const mouseModel = animaBundle.farmSmall.get('house-mouse');
  const mouseGroup = makeAnimalGroup(scene, mouseModel, 6);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const part of mouseGroup.parts as any[]) {
    if (!part.coarse && part.mesh) {
      part.mesh.castShadow = true;
      part.mesh.receiveShadow = true;
    }
  }
  const mouseSurface = makeSurface({ height: () => 0.02 });
  const mice: MouseEntity[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mouseMotions: any[] = [];

  for (let i = 0; i < 6; i++) {
    const pos = new THREE.Vector3(6 + Math.random() * 8, 0.02, -20 + Math.random() * 8);
    const m: MouseEntity = {
      id: i,
      position: pos,
      velocity: new THREE.Vector3(),
      alive: true,
      wanderAngle: Math.random() * Math.PI * 2,
      wanderTimer: Math.random() * 2,
      phase: Math.random() * 6,
    };
    mice.push(m);
    const motion = makeAnimalMotion({
      model: mouseModel,
      ground: mouseSurface,
      phase: m.phase,
      path: (t: number, out: THREE.Vector2) => {
        out.set(m.position.x + Math.sin(m.wanderAngle) * 0.05 * t, m.position.z + Math.cos(m.wanderAngle) * 0.05 * t);
      },
    });
    mouseMotions.push(motion);
  }

  const updateMiceVisuals = (seconds: number) => {
    mouseGroup.reset(animaBundle.view);
    for (let i = 0; i < mice.length; i++) {
      const m = mice[i];
      if (!m.alive) continue;
      const pose = mouseMotions[i]({
        seconds,
        heading: Math.atan2(Math.cos(m.wanderAngle), Math.sin(m.wanderAngle)),
      });
      if (pose) {
        pose.position.copy(m.position);
        pose.scale = 1.6; // Make mice clearly readable in basement
        mouseGroup.place(pose);
      }
    }
    mouseGroup.finish();
  };

  // Real Fountain GLB at (6, 9)
  const fountain = normalizeModel(rawModels.fountain, 2.1);
  fountain.position.set(6, 0, 9);
  scene.add(fountain);
  colliders.push({ minX: 4.8, maxX: 7.2, minZ: 7.8, maxZ: 10.2, minY: 0, maxY: 0.9 });

  // Animated Stray Cat waiting by Fountain
  const strayCatPos = new THREE.Vector3(8.5, 0, 9.2);
  const strayCatHandle = createAnimatedCat(scene, animaBundle, BREEDS.calico);
  const strayMarker = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 0),
    new THREE.MeshBasicMaterial({ color: 0x4ade80 })
  );
  strayMarker.position.set(8.5, 1.05, 9.2);
  scene.add(strayMarker);

  // Real Street Lamps GLBs
  [
    [-4, -4],
    [14, -6],
    [2, 12],
    [-11, 5],
    [19, 3],
  ].forEach(([lx, lz]) => {
    const lamp = normalizeModel(rawModels.streetLamp, 4.2);
    lamp.position.set(lx, 0, lz);
    scene.add(lamp);

    const pl = new THREE.PointLight(0xffb84d, 0, 18);
    pl.position.set(lx, 3.8, lz);
    scene.add(pl);
    lampLights.push(pl);
  });

  // Day/Night Updater
  const skyDay = new THREE.Color(0x88c9e8);
  const skySunset = new THREE.Color(0xf6a96e);
  const skyNight = new THREE.Color(0x162238);
  const currentSky = new THREE.Color();

  const updateDayNight = (t: number) => {
    const sunAngle = (t - 0.25) * Math.PI * 2;
    const elevation = Math.sin(sunAngle);
    const sx = Math.cos(sunAngle) * 52;
    const sy = elevation * 48;
    sunLight.position.set(sx * 0.55, Math.max(6, sy * 0.65), 14);
    sunDisc.position.set(sx, sy, -26);
    sunDisc.visible = elevation > -0.1;

    if (elevation > 0.25) {
      currentSky.copy(skySunset).lerp(skyDay, Math.min(1, (elevation - 0.25) * 2));
      sunLight.intensity = 1.9;
      sunLight.color.setHex(0xfff1cc);
      hemiLight.intensity = 1.0;
      cloudMat.color.setHex(0xfffaf0);
    } else if (elevation > -0.15) {
      const k = (elevation + 0.15) / 0.4;
      currentSky.copy(skyNight).lerp(skySunset, k);
      sunLight.intensity = 0.45 + k * 1.15;
      sunLight.color.setHex(0xffbe7b);
      hemiLight.intensity = 0.4 + k * 0.5;
      cloudMat.color.setHex(0xfde2c4);
    } else {
      currentSky.copy(skyNight);
      sunLight.intensity = 0.28;
      sunLight.color.setHex(0x9bc4f0);
      hemiLight.intensity = 0.32;
      cloudMat.color.setHex(0x3a4d6b);
    }

    scene.background = currentSky;
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(currentSky);
    }

    const nightFactor = Math.max(0, Math.min(1, (-elevation + 0.15) * 2.2));
    starMat.opacity = nightFactor * 0.9;
    lampLights.forEach((pl) => {
      pl.intensity = nightFactor * 4.2;
    });
  };

  return {
    colliders,
    mice,
    updateMiceVisuals,
    bellMesh,
    fishMesh,
    scentTrailGroup,
    milkmanPos,
    milkmanMarker,
    strayCatPos,
    strayCatHandle,
    strayCatVisible: true,
    strayMarker,
    waterMesh,
    boatGroup,
    cloudsGroup,
    lampLights,
    sunLight,
    hemiLight,
    sunDisc,
    stars,
    updateDayNight,
  };
}
