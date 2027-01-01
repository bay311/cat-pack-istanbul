import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ColliderBox, MouseEntity } from './types';
import { AnimaPackBundle, AnimatedCatHandle, createAnimatedCat } from './animaCats';
import { BREEDS } from './breeds';
import { convertToGhibliToon, createGhibliSkyDome, getGhibliToonGradient } from './toon';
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

function createGhibliCobbleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Warm sandy Mediterranean mortar
  ctx.fillStyle = '#bfa484';
  ctx.fillRect(0, 0, 512, 512);

  const colors = ['#e8d8be', '#dcc6a4', '#efe2cd', '#cfb694', '#e3cfb1', '#d6bfa2'];
  const rowH = 24;
  for (let row = 0; row < 512 / rowH; row++) {
    const y = row * rowH;
    let x = -(row % 2) * 18;
    let colIdx = row * 7;
    while (x < 512) {
      colIdx++;
      const w = 22 + ((colIdx * 13) % 16);
      const h = rowH - 3;
      const jitterY = ((colIdx * 5) % 3) - 1;
      ctx.fillStyle = colors[(colIdx * 3 + row) % colors.length];
      ctx.strokeStyle = 'rgba(125, 96, 68, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(x + 1.5, y + 1.5 + jitterY * 0.5, w - 3, h, 5);
      ctx.fill();
      ctx.stroke();

      // Sunlit top watercolor rim
      ctx.fillStyle = 'rgba(255, 250, 236, 0.36)';
      ctx.fillRect(x + 5, y + 3.5 + jitterY * 0.5, Math.max(6, w - 11), 2.5);
      x += w;
    }
  }

  // Soft mossy crevices
  for (let i = 0; i < 45; i++) {
    ctx.fillStyle = 'rgba(118, 162, 78, 0.28)';
    ctx.beginPath();
    ctx.arc((i * 97) % 512, (i * 173) % 512, 2 + (i % 4), 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(36, 36);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function normalizeModel(
  root: THREE.Object3D,
  targetHeight: number,
  targetByMaxAxis = false,
  pastelTint?: number
): THREE.Group {
  const wrapper = new THREE.Group();
  const clone = root.clone(true);
  convertToGhibliToon(clone, 1.14, pastelTint);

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
  const grad = getGhibliToonGradient();

  // Load Istanbul GLBs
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

  // Ghibli Sky Dome + Bright Pastel Lighting
  const skyDome = createGhibliSkyDome();
  scene.add(skyDome.mesh);

  const hemiLight = new THREE.HemisphereLight(0xdff2ff, 0xe0b589, 1.28);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff2cc, 1.65);
  sunLight.position.set(24, 34, 16);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 120;
  const d = 48;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  scene.add(sunLight);

  // Sun Disc & Billowy Studio Ghibli Cumulus Clouds
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 20, 20),
    new THREE.MeshBasicMaterial({ color: 0xfff7c2 })
  );
  scene.add(sunDisc);

  const cloudsGroup = new THREE.Group();
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xfffcf5, transparent: true, opacity: 0.95 });
  const cloudShadowMat = new THREE.MeshBasicMaterial({ color: 0xe2eaf6, transparent: true, opacity: 0.9 });
  [
    // Hero cumulus towers floating gracefully above the Bosphorus & Mosque vista
    [76, 17.5, -4.0, 2.3],
    [72, 15.5, 17.0, 1.9],
    [66, 15.0, -21.0, 2.1],
    [-46, 16, -62, 2.2],
    [10, 19, -74, 2.6],
    [-38, 17, 66, 2.3],
    [42, 16, 58, 2.1],
  ].forEach(([cx, cy, cz, sc]) => {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    cg.scale.setScalar(sc);
    const p1 = new THREE.Mesh(new THREE.SphereGeometry(3.2, 12, 10), cloudMat);
    const p2 = new THREE.Mesh(new THREE.SphereGeometry(2.5, 12, 10), cloudMat);
    p2.position.set(2.6, -0.4, 0.3);
    const p3 = new THREE.Mesh(new THREE.SphereGeometry(2.3, 12, 10), cloudMat);
    p3.position.set(-2.5, -0.5, -0.3);
    const p4 = new THREE.Mesh(new THREE.SphereGeometry(2.3, 12, 10), cloudMat);
    p4.position.set(0.4, 1.9, 0.1);
    const base = new THREE.Mesh(new THREE.SphereGeometry(2.8, 12, 10), cloudShadowMat);
    base.scale.set(1.4, 0.45, 1.1);
    base.position.set(0, -1.6, 0);
    cg.add(p1, p2, p3, p4, base);
    cloudsGroup.add(cg);
  });
  scene.add(cloudsGroup);

  // Night Stars
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(320 * 3);
  for (let i = 0; i < 320; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.44;
    const r = 115;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 10;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xfff8dc, size: 0.65, transparent: true, opacity: 0 });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // Expanded 120m x 120m Sunlit Cobblestone District (x: -60..28, z: -60..60)
  const cobbleTex = createGhibliCobbleTexture();
  const groundMat = new THREE.MeshToonMaterial({
    map: cobbleTex,
    gradientMap: grad,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(-32, 0, 0);
  ground.receiveShadow = true;
  scene.add(ground);

  // Warm Sandstone Sidewalk Curbs & Harbor Promenade (gives crisp Ghibli street framing!)
  const sidewalkMat = new THREE.MeshToonMaterial({ color: 0xead9be, gradientMap: grad });
  const addWalk = (x: number, z: number, w: number, d: number, h = 0.08) => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), sidewalkMat);
    slab.position.set(x, h / 2, z);
    slab.receiveShadow = true;
    scene.add(slab);
  };
  addWalk(-2, -4.35, 42, 1.8);
  addWalk(1, 4.35, 11, 1.8);
  addWalk(20.5, 4.35, 13, 1.8);
  addWalk(9.5, 6.8, 7.5, 7.2, 0.05); // Fountain Plaza apron
  addWalk(26.2, 0, 4.4, 118, 0.06); // Bosphorus waterfront promenade

  // Sparkling Ghibli Turquoise Bosphorus Sea (East side x > 28)
  const waterMat = new THREE.MeshToonMaterial({
    color: 0x2ba9c8,
    gradientMap: grad,
  });
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(90, 150), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(73, -0.25, 0);
  scene.add(waterMesh);

  // Quay Promenade & Stone Coping
  const quayMat = new THREE.MeshToonMaterial({ color: 0xe2d2b8, gradientMap: grad });
  const quay = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.75, 120), quayMat);
  quay.position.set(28, 0.08, 0);
  quay.receiveShadow = true;
  scene.add(quay);

  // Wooden Pier at (28..34.5, z: -2..2)
  const woodMat = new THREE.MeshToonMaterial({ color: 0xa66b38, gradientMap: grad });
  const pier = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.3, 4.4), woodMat);
  pier.position.set(31.2, 0.15, 0);
  pier.castShadow = true;
  pier.receiveShadow = true;
  scene.add(pier);
  colliders.push({ minX: 27.8, maxX: 34.6, minZ: -2.2, maxZ: 2.2, minY: 0, maxY: 0.3 });

  // Fishing Boats along Bosphorus
  const boatGroup = normalizeModel(rawModels.fishingBoat, 5.2, true);
  boatGroup.position.set(35.5, -0.15, 6.2);
  boatGroup.rotation.y = 0.25;
  scene.add(boatGroup);

  const boat2 = normalizeModel(rawModels.fishingBoat, 5.6, true);
  boat2.position.set(42, -0.15, -18);
  boat2.rotation.y = -0.35;
  scene.add(boat2);

  // Fish Crate at end of Pier
  const fishCrate = normalizeModel(rawModels.crate, 0.75);
  fishCrate.position.set(33.2, 0.3, 0);
  scene.add(fishCrate);
  colliders.push({ minX: 32.7, maxX: 33.7, minZ: -0.5, maxZ: 0.5, minY: 0.3, maxY: 1.05 });

  const fishMesh = new THREE.Group();
  const fishBody = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.12, 0.35, 6, 10),
    new THREE.MeshToonMaterial({ color: 0x38bdf8, gradientMap: grad })
  );
  fishBody.rotation.z = Math.PI / 2;
  fishMesh.add(fishBody);
  const fishTail = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.15, 3),
    new THREE.MeshToonMaterial({ color: 0x0284c7, gradientMap: grad })
  );
  fishTail.rotation.z = -Math.PI / 2;
  fishTail.position.x = -0.24;
  fishMesh.add(fishTail);
  fishMesh.position.set(33.2, 1.25, 0);
  scene.add(fishMesh);

  // Cozy Proportional Houses framing the Central Alley & Outer Karakoy Blocks
  const placeHouse = (
    raw: THREE.Group,
    height: number,
    x: number,
    z: number,
    rotY: number,
    pastelTint?: number
  ) => {
    const h = normalizeModel(raw, height, false, pastelTint);
    h.position.set(x, 0, z);
    h.rotation.y = rotY;
    scene.add(h);

    const box = new THREE.Box3().setFromObject(h);
    colliders.push({
      minX: box.min.x + 0.3,
      maxX: box.max.x - 0.3,
      minZ: box.min.z + 0.3,
      maxZ: box.max.z - 0.3,
      minY: 0,
      maxY: box.max.y,
      isWall: true,
    });
  };

  // Cozy Central Alley & Start Screen Frame (buildings lining BOTH sides!)
  placeHouse(rawModels.ottomanHouse, 5.9, -17.5, -7.0, 0, 0xfaecd4);
  placeHouse(rawModels.ottomanHouse, 5.8, -1.5, -6.9, 0, 0xbfe4f7);
  placeHouse(rawModels.villageHouse, 5.5, 5.6, -7.0, 0, 0xf6c9b8);
  placeHouse(rawModels.ottomanHouse, 5.8, 22.0, -7.2, 0, 0xf6de9c);

  placeHouse(rawModels.villageHouse, 5.4, -10.5, 8.5, Math.PI / 2, 0xf7ebd2);
  placeHouse(rawModels.ottomanHouse, 5.9, -1.2, 7.1, Math.PI, 0xf5c8b7);
  placeHouse(rawModels.villageHouse, 5.5, 4.1, 7.5, Math.PI, 0xc0e4f6);
  placeHouse(rawModels.ottomanHouse, 5.8, 15.6, 7.1, Math.PI, 0xf6dd9b);
  placeHouse(rawModels.villageHouse, 5.5, 22.2, 7.2, Math.PI, 0xdff0db);

  // Expanded Outer Neighborhood Blocks (2.5x–3x exploration area!)
  placeHouse(rawModels.ottomanHouse, 6.2, -26.0, -18.0, 0.2, 0xf6c9b8);
  placeHouse(rawModels.villageHouse, 5.6, -24.0, 2.0, Math.PI / 2, 0xbfe4f7);
  placeHouse(rawModels.ottomanHouse, 6.0, -28.0, 22.0, Math.PI / 3, 0xfaecd4);
  placeHouse(rawModels.ottomanHouse, 6.4, -44.0, -8.0, Math.PI / 2, 0xf6de9c);
  placeHouse(rawModels.villageHouse, 5.8, -42.0, 16.0, 0.4, 0xc0e4f6);
  placeHouse(rawModels.ottomanHouse, 6.0, -18.0, -36.0, 0, 0xf7ebd2);
  placeHouse(rawModels.ottomanHouse, 5.8, 4.0, -38.0, -0.3, 0xf5c8b7);
  placeHouse(rawModels.villageHouse, 5.5, 18.0, 32.0, -Math.PI / 2, 0xbfe4f7);
  placeHouse(rawModels.ottomanHouse, 6.0, -14.0, 38.0, Math.PI, 0xf6de9c);
  placeHouse(rawModels.ottomanHouse, 5.6, 18.0, -32.0, -Math.PI / 2, 0xfaecd4);

  // Distant Anatolian Shore & Iconic Mosque Dome + Minaret across the Bosphorus (visible down the alley!)
  const horizonShoreMat = new THREE.MeshToonMaterial({ color: 0xa4c3ba, gradientMap: grad });
  const mosqueStoneMat = new THREE.MeshToonMaterial({ color: 0xf4e8d2, gradientMap: grad });
  const mosqueDomeMat = new THREE.MeshToonMaterial({ color: 0x6f8fa6, gradientMap: grad });

  const hill1 = new THREE.Mesh(new THREE.ConeGeometry(28, 12, 16), horizonShoreMat);
  hill1.scale.set(0.6, 1, 2.2);
  hill1.position.set(104, 4.5, -18);
  scene.add(hill1);
  const hill2 = new THREE.Mesh(new THREE.ConeGeometry(24, 10, 16), horizonShoreMat);
  hill2.scale.set(0.6, 1, 2.0);
  hill2.position.set(102, 3.8, 22);
  scene.add(hill2);

  const mosqueGroup = new THREE.Group();
  mosqueGroup.position.set(92, 0, 1.5);
  const mBase = new THREE.Mesh(new THREE.BoxGeometry(8, 5.2, 11), mosqueStoneMat);
  mBase.position.y = 2.6;
  const mDome = new THREE.Mesh(new THREE.SphereGeometry(4.2, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mosqueDomeMat);
  mDome.position.y = 5.0;
  mosqueGroup.add(mBase, mDome);
  [-5.2, 5.2].forEach((mz) => {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 13.5, 10), mosqueStoneMat);
    shaft.position.set(-1.5, 6.75, mz);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.8, 10), mosqueDomeMat);
    spire.position.set(-1.5, 14.8, mz);
    mosqueGroup.add(shaft, spire);
  });
  scene.add(mosqueGroup);

  // Galata Tower Landmark in the Western Skyline
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 3.0, 18, 16),
    new THREE.MeshToonMaterial({ color: 0xe6d7be, gradientMap: grad })
  );
  tower.position.set(-48, 9, -28);
  tower.castShadow = true;
  scene.add(tower);
  const towerRoof = new THREE.Mesh(
    new THREE.ConeGeometry(3.2, 4.5, 16),
    new THREE.MeshToonMaterial({ color: 0x4c627a, gradientMap: grad })
  );
  towerRoof.position.set(-48, 20.2, -28);
  scene.add(towerRoof);
  colliders.push({ minX: -51, maxX: -45, minZ: -31, maxZ: -25, minY: 0, maxY: 18, isWall: true });

  // Overhead Ghibli Alley Clotheslines & Colorful Cloths (adds vertical charm to the street!)
  const ropeMat = new THREE.MeshBasicMaterial({ color: 0x5c4028 });
  const clothColors = [0xfef3c7, 0x93c5fd, 0xfca5a5, 0xfde68a, 0xa7f3d0];
  [
    [4.8, 4.15],
    [18.8, 4.35],
  ].forEach(([lx, ly], lIdx) => {
    const linePts: THREE.Vector3[] = [];
    for (let s = 0; s <= 12; s++) {
      const t = s / 12;
      const pz = -4.6 + t * 9.2;
      const sag = Math.sin(t * Math.PI) * 0.55;
      linePts.push(new THREE.Vector3(lx, ly - sag, pz));
    }
    const lineGeo = new THREE.BufferGeometry().setFromPoints(linePts);
    scene.add(new THREE.Line(lineGeo, ropeMat));

    for (let c = 0; c < 4; c++) {
      const t = 0.2 + c * 0.2;
      const pz = -4.6 + t * 9.2;
      const sag = Math.sin(t * Math.PI) * 0.55;
      const cw = 0.52 + (c % 2) * 0.16;
      const ch = 0.62 + ((c + lIdx) % 2) * 0.2;
      const cloth = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, ch, cw),
        new THREE.MeshToonMaterial({ color: clothColors[(c + lIdx) % clothColors.length], gradientMap: grad })
      );
      cloth.position.set(lx, ly - sag - ch * 0.5, pz);
      cloth.rotation.z = 0.08 * (c % 2 === 0 ? 1 : -1);
      scene.add(cloth);
    }
  });

  // Striped Cafe Awnings & Cozy Turkish Tea Tables along the alley sidewalks
  const addAwning = (x: number, z: number, rotY: number, colorHex: number) => {
    const aw = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.14, 1.3),
      new THREE.MeshToonMaterial({ color: colorHex, gradientMap: grad })
    );
    aw.position.set(x, 2.35, z);
    aw.rotation.y = rotY;
    aw.rotation.x = z < 0 ? 0.32 : -0.32;
    aw.castShadow = true;
    scene.add(aw);
  };
  addAwning(-1.5, -4.1, 0, 0xd96b52);
  addAwning(5.6, -4.1, 0, 0x3b8ea5);
  addAwning(-1.2, 4.2, 0, 0xd98a3c);

  const cafeWoodMat = new THREE.MeshToonMaterial({ color: 0x8b5a2b, gradientMap: grad });
  const teaGlassMat = new THREE.MeshToonMaterial({ color: 0xc83e2b, gradientMap: grad });
  [
    [1.6, -4.0],
    [6.3, 4.6],
    [12.4, 5.2],
  ].forEach(([tx, tz]) => {
    const tbl = new THREE.Group();
    tbl.position.set(tx, 0.08, tz);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.07, 12), cafeWoodMat);
    top.position.y = 0.62;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.6, 8), cafeWoodMat);
    leg.position.y = 0.3;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.1, 8), teaGlassMat);
    cup.position.set(0.1, 0.7, 0.06);
    const stool = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.32), cafeWoodMat);
    stool.position.set(-0.52, 0.19, 0.15);
    tbl.add(top, leg, cup, stool);
    scene.add(tbl);
  });

  // Cypress Trees & Multi-Puff Ghibli Flower Planters / Bougainvillea Vines
  const potMat = new THREE.MeshToonMaterial({ color: 0xc96f44, gradientMap: grad });
  const leafMat = new THREE.MeshToonMaterial({ color: 0x4b8742, gradientMap: grad });
  const leafLightMat = new THREE.MeshToonMaterial({ color: 0x67a454, gradientMap: grad });
  const flowerPinkMat = new THREE.MeshToonMaterial({ color: 0xf47296, gradientMap: grad });
  const flowerGoldMat = new THREE.MeshToonMaterial({ color: 0xfbbf24, gradientMap: grad });

  const addFlowerPlanter = (tx: number, tz: number, pinkFlowers = true) => {
    const g = new THREE.Group();
    g.position.set(tx, 0, tz);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.25, 0.44, 14), potMat);
    pot.position.y = 0.22;
    pot.castShadow = true;
    g.add(pot);

    const puffs: [number, number, number, number][] = [
      [0, 0.62, 0, 0.36],
      [-0.22, 0.56, 0.14, 0.26],
      [0.22, 0.58, -0.1, 0.25],
      [0.05, 0.82, 0.06, 0.24],
    ];
    puffs.forEach(([px, py, pz, pr], pi) => {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(pr, 14, 12),
        pi % 2 === 0 ? leafMat : leafLightMat
      );
      m.position.set(px, py, pz);
      m.castShadow = true;
      g.add(m);
    });

    const fMat = pinkFlowers ? flowerPinkMat : flowerGoldMat;
    [
      [-0.14, 0.78, 0.2],
      [0.18, 0.72, 0.16],
      [0.02, 0.96, -0.05],
    ].forEach(([fx, fy, fz]) => {
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), fMat);
      fl.position.set(fx, fy, fz);
      g.add(fl);
    });
    scene.add(g);
  };

  [
    [-3.6, -4.1],
    [1.8, -4.3],
    [3.5, 4.1],
    [7.4, -4.1],
    [19.2, -4.1],
    [19.5, 4.1],
    [13.5, 10.5],
    [-16.0, -10.0],
    [-18.0, 15.0],
    [23.0, -16.0],
    [23.0, 18.0],
    [-32.0, -24.0],
    [-30.0, 28.0],
    [8.0, 38.0],
  ].forEach(([tx, tz], idx) => {
    if (idx >= 6 && idx % 2 === 0) {
      const cy = normalizeModel(rawModels.cypress, 4.4);
      cy.position.set(tx, 0, tz);
      scene.add(cy);
    } else {
      addFlowerPlanter(tx, tz, idx % 2 === 0);
    }
  });

  // Milkman Mehmet's Stall (2.4m cozy scale!) at (-10.5, -10.5)
  const stall = normalizeModel(rawModels.marketStall, 2.5);
  stall.position.set(-10.5, 0, -10.5);
  scene.add(stall);
  colliders.push({ minX: -11.7, maxX: -9.3, minZ: -11.4, maxZ: -9.6, minY: 0, maxY: 1.0 });

  const jugMat = new THREE.MeshToonMaterial({ color: 0xf8fafc, gradientMap: grad });
  [-0.5, -0.1, 0.4].forEach((jx) => {
    const jug = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.36, 10), jugMat);
    jug.position.set(-10.5 + jx, 1.0, -10.3);
    scene.add(jug);
  });

  const mehmet = new THREE.Group();
  mehmet.position.set(-10.5, 0, -11.5);
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.34, 0.95, 10),
    new THREE.MeshToonMaterial({ color: 0xfff8eb, gradientMap: grad })
  );
  torso.position.y = 0.85;
  mehmet.add(torso);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 12, 12),
    new THREE.MeshToonMaterial({ color: 0xf2c6a0, gradientMap: grad })
  );
  head.position.y = 1.5;
  mehmet.add(head);
  const fez = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.15, 0.16, 10),
    new THREE.MeshToonMaterial({ color: 0xb8332a, gradientMap: grad })
  );
  fez.position.y = 1.72;
  mehmet.add(fez);
  scene.add(mehmet);

  const milkmanPos = new THREE.Vector3(-10.5, 0, -8.8);
  const milkmanMarker = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 0),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  milkmanMarker.position.set(-10.5, 2.25, -11.5);
  scene.add(milkmanMarker);

  // Climbable Crate Steps & Balcony beside Village House (-6.8, 7.8)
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
  addCrateStep(-6.5, 0, 2.8, 0.72);
  addCrateStep(-6.8, 0, 4.5, 1.3);
  addCrateStep(-7.0, 0, 6.2, 1.85);

  const balconyDeck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.24, 2.6), woodMat);
  balconyDeck.position.set(-7.2, 2.3, 8.5);
  balconyDeck.castShadow = true;
  balconyDeck.receiveShadow = true;
  scene.add(balconyDeck);
  colliders.push({
    minX: -8.8,
    maxX: -5.6,
    minZ: 7.2,
    maxZ: 9.8,
    minY: 2.15,
    maxY: 2.42,
  });

  // Silver Bell on Balcony
  const bellMesh = new THREE.Group();
  const bellBody = new THREE.Mesh(
    new THREE.ConeGeometry(0.2, 0.32, 14),
    new THREE.MeshToonMaterial({ color: 0xfacc15, gradientMap: grad })
  );
  bellMesh.add(bellBody);
  bellMesh.position.set(-7.2, 2.9, 8.5);
  scene.add(bellMesh);

  // Golden Scent Trail
  const scentTrailGroup = new THREE.Group();
  [
    new THREE.Vector3(-10.5, 0.45, -7.2),
    new THREE.Vector3(-9.2, 0.45, -3.5),
    new THREE.Vector3(-7.6, 0.5, 0.2),
    new THREE.Vector3(-6.5, 0.95, 2.8),
    new THREE.Vector3(-6.8, 1.55, 4.5),
    new THREE.Vector3(-7.0, 2.15, 6.2),
    new THREE.Vector3(-7.2, 2.75, 8.2),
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

  // Basement Courtyard ("Подвал") at x: 10..21, z: -22..-11
  const cellarMat = new THREE.MeshToonMaterial({
    map: cobbleTex,
    color: 0xccb89e,
    gradientMap: grad,
  });
  const cellarFloor = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), cellarMat);
  cellarFloor.rotation.x = -Math.PI / 2;
  cellarFloor.position.set(15.5, 0.02, -16.5);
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
  addWall(15.5, -22, 11.6, 2.5, 0.7);
  addWall(10, -16.5, 0.7, 2.5, 11);
  addWall(21, -16.5, 0.7, 2.5, 11);
  addWall(12.0, -11, 4.0, 2.5, 0.7);
  addWall(19.0, -11, 4.0, 2.5, 0.7);

  const cellarLight = new THREE.PointLight(0xffaa4d, 2.4, 16);
  cellarLight.position.set(15.5, 2.4, -16.5);
  scene.add(cellarLight);

  // 6 Animated House Mice in Basement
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
    const pos = new THREE.Vector3(11.5 + Math.random() * 8, 0.02, -20.5 + Math.random() * 8);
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
    mouseMotions.push(
      makeAnimalMotion({
        model: mouseModel,
        ground: mouseSurface,
        phase: m.phase,
        path: (t: number, out: THREE.Vector2) => {
          out.set(m.position.x + Math.sin(m.wanderAngle) * 0.05 * t, m.position.z + Math.cos(m.wanderAngle) * 0.05 * t);
        },
      })
    );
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
        pose.scale = 1.9;
        mouseGroup.place(pose);
      }
    }
    mouseGroup.finish();
  };

  // Stone Fountain at (8.5, 6.5)
  const fountain = normalizeModel(rawModels.fountain, 1.65);
  fountain.position.set(8.5, 0, 6.5);
  scene.add(fountain);
  colliders.push({ minX: 7.5, maxX: 9.5, minZ: 5.5, maxZ: 7.5, minY: 0, maxY: 0.75 });

  // Animated Stray Cat waiting by Fountain
  const strayCatPos = new THREE.Vector3(10.5, 0, 6.8);
  const strayCatHandle = createAnimatedCat(scene, animaBundle, BREEDS.calico);
  const strayMarker = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.2, 0),
    new THREE.MeshBasicMaterial({ color: 0x4ade80 })
  );
  strayMarker.position.set(10.5, 1.1, 6.8);
  scene.add(strayMarker);

  // Street Lamps aligned neatly along sandstone sidewalks
  [
    [-3.8, 3.95],
    [11.8, -4.1],
    [5.8, 10.6],
    [-14.0, -4.1],
    [24.6, 4.15],
    [24.6, -4.15],
    [-26.0, -12.0],
    [-26.0, 16.0],
  ].forEach(([lx, lz]) => {
    const lamp = normalizeModel(rawModels.streetLamp, 3.05);
    lamp.position.set(lx, 0.08, lz);
    scene.add(lamp);

    const pl = new THREE.PointLight(0xffbe5c, 0, 16);
    pl.position.set(lx, 2.9, lz);
    scene.add(pl);
    lampLights.push(pl);
  });

  // Ghibli Day/Night Updater
  const topDay = new THREE.Color(0x4ea5e6), midDay = new THREE.Color(0x9bd7f5), horDay = new THREE.Color(0xfce7c4);
  const topSet = new THREE.Color(0x524c8a), midSet = new THREE.Color(0xe6846e), horSet = new THREE.Color(0xffc978);
  const topNit = new THREE.Color(0x0d152a), midNit = new THREE.Color(0x1b2b4b), horNit = new THREE.Color(0x2c4268);
  const cTop = new THREE.Color(), cMid = new THREE.Color(), cHor = new THREE.Color();

  const updateDayNight = (t: number) => {
    const sunAngle = (t - 0.25) * Math.PI * 2;
    const elevation = Math.sin(sunAngle);
    const sx = Math.cos(sunAngle) * 75;
    const sy = elevation * 65;
    sunLight.position.set(sx * 0.5, Math.max(8, sy * 0.65), 18);
    sunDisc.position.set(sx, sy, -38);
    sunDisc.visible = elevation > -0.1;

    if (elevation > 0.25) {
      const k = Math.min(1, (elevation - 0.25) * 2);
      cTop.copy(topSet).lerp(topDay, k);
      cMid.copy(midSet).lerp(midDay, k);
      cHor.copy(horSet).lerp(horDay, k);
      sunLight.intensity = 1.65;
      sunLight.color.setHex(0xfff1cc);
      hemiLight.intensity = 1.28;
      cloudMat.color.setHex(0xfffcf5);
    } else if (elevation > -0.15) {
      const k = (elevation + 0.15) / 0.4;
      cTop.copy(topNit).lerp(topSet, k);
      cMid.copy(midNit).lerp(midSet, k);
      cHor.copy(horNit).lerp(horSet, k);
      sunLight.intensity = 0.5 + k * 1.05;
      sunLight.color.setHex(0xffb870);
      hemiLight.intensity = 0.55 + k * 0.6;
      cloudMat.color.setHex(0xfde0c4);
    } else {
      cTop.copy(topNit);
      cMid.copy(midNit);
      cHor.copy(horNit);
      sunLight.intensity = 0.35;
      sunLight.color.setHex(0xa2c6f5);
      hemiLight.intensity = 0.48;
      cloudMat.color.setHex(0x4a5e82);
    }

    skyDome.updateColors(cTop, cMid, cHor);
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(cHor);
    }

    const nightFactor = Math.max(0, Math.min(1, (-elevation + 0.15) * 2.2));
    starMat.opacity = nightFactor * 0.9;
    lampLights.forEach((pl) => {
      pl.intensity = nightFactor * 4.5;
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
