import * as THREE from 'three';
import { ColliderBox, MouseEntity } from './types';
import { buildCatMesh } from './catMesh';
import { BREEDS } from './breeds';

export interface WorldObjects {
  colliders: ColliderBox[];
  mice: MouseEntity[];
  bellMesh: THREE.Group;
  fishMesh: THREE.Group;
  scentTrailGroup: THREE.Group;
  milkmanPos: THREE.Vector3;
  milkmanMarker: THREE.Mesh;
  strayCatPos: THREE.Vector3;
  strayCatGroup: THREE.Group;
  strayMarker: THREE.Mesh;
  waterMesh: THREE.Mesh;
  boatGroup: THREE.Group;
  lampLights: THREE.PointLight[];
  lampBulbs: THREE.Mesh[];
  windowMaterials: THREE.MeshStandardMaterial[];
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

  ctx.fillStyle = '#473e35';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#222';
  bCtx.fillRect(0, 0, 512, 512);

  const colors = ['#786c5e', '#6c6154', '#857766', '#61564a', '#8c7e6c'];
  for (let y = 0; y < 512; y += 32) {
    const offset = (y / 32) % 2 === 0 ? 0 : 16;
    for (let x = -16; x < 512; x += 32) {
      ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
      ctx.beginPath();
      ctx.roundRect(x + offset + 2, y + 2, 28, 28, 6);
      ctx.fill();

      bCtx.fillStyle = `rgb(${160 + Math.random() * 60},${160 + Math.random() * 60},${160 + Math.random() * 60})`;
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

function createPlasterTexture(baseHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWoodTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#854d0e';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? '#78440c' : '#925614';
    ctx.fillRect(0, y, 256, 30);
    ctx.fillStyle = '#451a03';
    ctx.fillRect(0, y + 30, 256, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStripeTexture(c1: string, c2: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  for (let x = 0; x < 128; x += 32) {
    ctx.fillStyle = (x / 32) % 2 === 0 ? c1 : c2;
    ctx.fillRect(x, 0, 32, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMouseMesh(): THREE.Group {
  const g = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: 0x71717a, roughness: 0.8 });
  const pink = new THREE.MeshStandardMaterial({ color: 0xf4a9a8, roughness: 0.6 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), fur);
  body.scale.set(0.85, 0.75, 1.35);
  body.position.y = 0.12;
  body.castShadow = true;
  g.add(body);

  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), pink);
  earL.position.set(-0.08, 0.22, 0.12);
  earL.scale.set(1, 1, 0.4);
  g.add(earL);

  const earR = earL.clone();
  earR.position.x = 0.08;
  g.add(earR);

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.008, 0.28, 6), pink);
  tail.rotation.x = Math.PI / 2.3;
  tail.position.set(0, 0.1, -0.26);
  g.add(tail);

  return g;
}

export function buildIstanbulWorld(scene: THREE.Scene): WorldObjects {
  const colliders: ColliderBox[] = [];
  const lampLights: THREE.PointLight[] = [];
  const lampBulbs: THREE.Mesh[] = [];
  const windowMaterials: THREE.MeshStandardMaterial[] = [];

  // Lighting
  const hemiLight = new THREE.HemisphereLight(0xffeeb1, 0x3b2f2f, 0.85);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.8);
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

  // Sun Disc in Sky
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  scene.add(sunDisc);

  // Stars for Night Sky
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(300 * 3);
  for (let i = 0; i < 300; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42;
    const r = 68;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 8;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.45, transparent: true, opacity: 0 });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // Ground (Cobblestone Plaza with Bump Map)
  const cobble = createCobbleTextures();
  const groundMat = new THREE.MeshStandardMaterial({
    map: cobble.map,
    bumpMap: cobble.bump,
    bumpScale: 0.08,
    roughness: 0.88,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(54, 54), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const woodTex = createWoodTexture();
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.82 });

  // Bosphorus Water (East side x > 22)
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0e7490,
    roughness: 0.16,
    metalness: 0.45,
  });
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(50, 90, 24, 24), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(47, -0.25, 0);
  scene.add(waterMesh);

  // Quay wall & stone bollards
  const quayMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 });
  const quay = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 54), quayMat);
  quay.position.set(22, 0.1, 0);
  quay.receiveShadow = true;
  scene.add(quay);

  for (let bz = -20; bz <= 20; bz += 8) {
    if (bz >= -4 && bz <= 2) continue;
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.7, 10), quayMat);
    bollard.position.set(22, 0.85, bz);
    bollard.castShadow = true;
    scene.add(bollard);
  }

  // Wooden Pier
  const pier = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.32, 4.6), woodMat);
  pier.position.set(25, 0.16, -1);
  pier.castShadow = true;
  pier.receiveShadow = true;
  scene.add(pier);
  colliders.push({ minX: 22, maxX: 28, minZ: -3.25, maxZ: 1.25, minY: 0, maxY: 0.32 });

  // Fishing Boat moored beside pier
  const boatGroup = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.95, 3.2, 6, 12),
    new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.8 })
  );
  hull.rotation.x = Math.PI / 2;
  hull.scale.set(1.0, 1.0, 0.55);
  boatGroup.add(hull);
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.9, 1.3),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 })
  );
  cabin.position.set(0, 0.6, -0.3);
  boatGroup.add(cabin);
  boatGroup.position.set(28.5, -0.05, 5.5);
  boatGroup.rotation.y = 0.25;
  scene.add(boatGroup);

  // Fresh Fish Crate on Pier
  const fishCrate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 1.1), woodMat);
  fishCrate.position.set(26.5, 0.6, -1);
  fishCrate.castShadow = true;
  scene.add(fishCrate);
  colliders.push({ minX: 25.95, maxX: 27.05, minZ: -1.55, maxZ: -0.45, minY: 0.32, maxY: 0.92 });

  const fishMesh = new THREE.Group();
  const fishBody = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.11, 0.34, 6, 10),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.55, roughness: 0.25 })
  );
  fishBody.rotation.z = Math.PI / 2;
  fishMesh.add(fishBody);
  const fishTail = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.15, 3),
    new THREE.MeshStandardMaterial({ color: 0x0284c7 })
  );
  fishTail.rotation.z = -Math.PI / 2;
  fishTail.position.x = -0.23;
  fishMesh.add(fishTail);
  fishMesh.position.set(26.5, 1.08, -1);
  scene.add(fishMesh);

  // Detailed Ottoman Istanbul Building Helper
  const shutterMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.75 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 });

  const addBuilding = (
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    plasterHex: string,
    roofColor = 0xb45309
  ) => {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const wallMat = new THREE.MeshStandardMaterial({
      map: createPlasterTexture(plasterHex),
      roughness: 0.85,
    });
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    b.position.y = h / 2;
    b.castShadow = true;
    b.receiveShadow = true;
    group.add(b);

    // Upper Ottoman overhang (cumba)
    const cumba = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, h * 0.42, d + 0.6), wallMat);
    cumba.position.y = h * 0.78;
    cumba.castShadow = true;
    group.add(cumba);

    // Roof
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(w, d) * 0.76, 2.4, 4),
      new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.72 })
    );
    roof.position.y = h + 1.2;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    group.add(roof);

    // Windows on front/side faces
    const winMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0xf59e0b,
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    windowMaterials.push(winMat);

    [-w * 0.25, w * 0.25].forEach((wx) => {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 0.14), winMat);
      win.position.set(wx, h * 0.76, d / 2 + 0.32);
      group.add(win);

      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.7, 0.08), trimMat);
      frame.position.set(wx, h * 0.76, d / 2 + 0.28);
      group.add(frame);

      const shutL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.5, 0.1), shutterMat);
      shutL.position.set(wx - 0.75, h * 0.76, d / 2 + 0.32);
      group.add(shutL);

      const shutR = shutL.clone();
      shutR.position.x = wx + 0.75;
      group.add(shutR);
    });

    scene.add(group);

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

  addBuilding(-20, -16, 10, 8, 10, '#f3d5b5');
  addBuilding(-20, 14, 10, 7.5, 12, '#e6b89c', 0x9a3412);
  addBuilding(-8, 21, 14, 8, 8, '#f6e4c1');
  addBuilding(10, 21, 12, 7, 8, '#d99b78', 0x7c2d12);

  // Galata Tower Landmark with Balcony & Windows
  const towerMat = new THREE.MeshStandardMaterial({
    map: createPlasterTexture('#c2b29b'),
    roughness: 0.88,
  });
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.2, 19, 18), towerMat);
  tower.position.set(-22, 9.5, -2);
  tower.castShadow = true;
  scene.add(tower);

  const towerGallery = new THREE.Mesh(new THREE.CylinderGeometry(3.35, 3.1, 0.8, 18), trimMat);
  towerGallery.position.set(-22, 17.5, -2);
  scene.add(towerGallery);

  const towerRoof = new THREE.Mesh(
    new THREE.ConeGeometry(3.4, 4.8, 18),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 })
  );
  towerRoof.position.set(-22, 21.4, -2);
  scene.add(towerRoof);
  colliders.push({ minX: -25, maxX: -19, minZ: -5, maxZ: 1, minY: 0, maxY: 19, isWall: true });

  // Potted Olive / Cypress Trees around Plaza
  const potMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
  [
    [-4, -14],
    [-14, -4],
    [14, 14],
    [1, 15],
  ].forEach(([tx, tz]) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.32, 0.6, 10), potMat);
    pot.position.set(tx, 0.3, tz);
    pot.castShadow = true;
    scene.add(pot);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.4, 8), woodMat);
    trunk.position.set(tx, 1.1, tz);
    scene.add(trunk);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.4, 10), leafMat);
    crown.position.set(tx, 2.6, tz);
    crown.castShadow = true;
    scene.add(crown);
  });

  // Milkman Mehmet's Stall (-10, -8) with Striped Awning
  const stallGroup = new THREE.Group();
  stallGroup.position.set(-10, 0, -8);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.1, 1.6), woodMat);
  counter.position.y = 0.55;
  counter.castShadow = true;
  stallGroup.add(counter);

  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.16, 2.5),
    new THREE.MeshStandardMaterial({ map: createStripeTexture('#dc2626', '#fef3c7'), roughness: 0.7 })
  );
  awning.position.set(0, 2.75, 0.25);
  awning.rotation.x = 0.18;
  awning.castShadow = true;
  stallGroup.add(awning);

  const jugMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.45, roughness: 0.25 });
  [-0.95, -0.4, 0.85].forEach((jx) => {
    const jug = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 0.52, 12), jugMat);
    jug.position.set(jx, 1.36, 0.1);
    stallGroup.add(jug);
  });

  // Mehmet NPC
  const mehmet = new THREE.Group();
  mehmet.position.set(0, 0, -1.1);
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.42, 1.15, 10),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc })
  );
  torso.position.y = 1.05;
  mehmet.add(torso);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xe5b899 })
  );
  head.position.y = 1.85;
  mehmet.add(head);
  const fez = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.18, 0.2, 10),
    new THREE.MeshStandardMaterial({ color: 0x991b1b })
  );
  fez.position.y = 2.1;
  mehmet.add(fez);
  stallGroup.add(mehmet);

  scene.add(stallGroup);
  colliders.push({ minX: -11.9, maxX: -8.1, minZ: -8.8, maxZ: -7.2, minY: 0, maxY: 1.1 });

  const milkmanPos = new THREE.Vector3(-10, 0, -6.5);
  const milkmanMarker = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  milkmanMarker.position.set(-10, 2.8, -9.1);
  scene.add(milkmanMarker);

  // Parkour Crates & Balcony for Lost Bell (-15, 12.2)
  const addCrate = (x: number, y: number, z: number, w: number, h: number, d: number, useWood = true) => {
    const mat = useWood
      ? woodMat
      : new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.8 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y + h / 2, z);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      minY: y,
      maxY: y + h,
    });
  };

  addCrate(-13.5, 0, 5.2, 1.8, 0.9, 1.8);
  addCrate(-14.2, 0, 7.2, 1.8, 1.8, 1.8);
  addCrate(-14.8, 0, 9.5, 2.4, 2.7, 2.2);
  addCrate(-15, 2.8, 12.2, 4.2, 0.4, 3.2, false);

  const bellMesh = new THREE.Group();
  const bellBody = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.34, 14),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.18 })
  );
  bellMesh.add(bellBody);
  bellMesh.position.set(-15, 3.55, 12.2);
  scene.add(bellMesh);

  // Golden Scent Trail
  const scentTrailGroup = new THREE.Group();
  const trailPts = [
    new THREE.Vector3(-10, 0.6, -5),
    new THREE.Vector3(-11.5, 0.6, -1),
    new THREE.Vector3(-12.5, 0.7, 2.5),
    new THREE.Vector3(-13.5, 1.3, 5.2),
    new THREE.Vector3(-14.2, 2.2, 7.2),
    new THREE.Vector3(-14.8, 3.1, 9.5),
    new THREE.Vector3(-15, 3.6, 11.8),
  ];
  const orbMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.85 });
  trailPts.forEach((p) => {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), orbMat);
    orb.position.copy(p);
    scentTrailGroup.add(orb);
  });
  scentTrailGroup.visible = false;
  scene.add(scentTrailGroup);

  // Basement Courtyard ("Подвал")
  const cellarMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.92 });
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
  addWall(10, -22, 12.6, 3.2, 0.8);
  addWall(4, -16, 0.8, 3.2, 12);
  addWall(16, -16, 0.8, 3.2, 12);
  addWall(6.2, -10, 4.4, 3.2, 0.8);
  addWall(13.8, -10, 4.4, 3.2, 0.8);

  const cellarLight = new THREE.PointLight(0xf97316, 2.5, 16);
  cellarLight.position.set(10, 2.6, -16);
  scene.add(cellarLight);

  // 6 Mice
  const mice: MouseEntity[] = [];
  for (let i = 0; i < 6; i++) {
    const mesh = createMouseMesh();
    const pos = new THREE.Vector3(6 + Math.random() * 8, 0, -20 + Math.random() * 8);
    mesh.position.copy(pos);
    scene.add(mesh);
    mice.push({
      id: i,
      mesh,
      position: pos,
      velocity: new THREE.Vector3(),
      alive: true,
      wanderAngle: Math.random() * Math.PI * 2,
      wanderTimer: Math.random() * 2,
    });
  }

  // Ottoman Fountain in Plaza (6, 10)
  const fountainBase = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.3, 0.8, 16), quayMat);
  fountainBase.position.set(6, 0.4, 10);
  fountainBase.castShadow = true;
  scene.add(fountainBase);
  const fountainPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.5, 12), quayMat);
  fountainPillar.position.set(6, 1.15, 10);
  scene.add(fountainPillar);
  const fWater = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 0.1, 16), waterMat);
  fWater.position.set(6, 0.82, 10);
  scene.add(fWater);
  colliders.push({ minX: 4, maxX: 8, minZ: 8, maxZ: 12, minY: 0, maxY: 0.85 });

  // Stray Cat waiting by Fountain
  const strayParts = buildCatMesh(BREEDS.calico);
  strayParts.ring.visible = false;
  const strayCatGroup = strayParts.root;
  const strayCatPos = new THREE.Vector3(9.2, 0, 10.5);
  strayCatGroup.position.copy(strayCatPos);
  strayCatGroup.rotation.y = -Math.PI / 3;
  scene.add(strayCatGroup);

  const strayMarker = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.26, 0),
    new THREE.MeshBasicMaterial({ color: 0x4ade80 })
  );
  strayMarker.position.set(9.2, 1.45, 10.5);
  scene.add(strayMarker);

  // Streetlamps
  [
    [-4, -4],
    [14, -6],
    [2, 12],
    [-12, 6],
    [19, 3],
  ].forEach(([lx, lz]) => {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.12, 4.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7 })
    );
    pole.position.set(lx, 2.1, lz);
    pole.castShadow = true;
    scene.add(pole);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    bulb.position.set(lx, 4.3, lz);
    scene.add(bulb);
    lampBulbs.push(bulb);

    const pl = new THREE.PointLight(0xfbbf24, 0, 18);
    pl.position.set(lx, 4.1, lz);
    scene.add(pl);
    lampLights.push(pl);
  });

  // Day/Night Cycle Updater
  const skyDay = new THREE.Color(0x60a5fa);
  const skySunset = new THREE.Color(0xf97316);
  const skyNight = new THREE.Color(0x0b1120);
  const currentSky = new THREE.Color();

  const updateDayNight = (t: number) => {
    const sunAngle = (t - 0.25) * Math.PI * 2;
    const elevation = Math.sin(sunAngle);
    const sx = Math.cos(sunAngle) * 48;
    const sy = elevation * 48;
    sunLight.position.set(sx * 0.6, Math.max(5, sy * 0.65), 14);
    sunDisc.position.set(sx, sy, -22);
    sunDisc.visible = elevation > -0.1;

    if (elevation > 0.25) {
      currentSky.copy(skySunset).lerp(skyDay, Math.min(1, (elevation - 0.25) * 2));
      sunLight.intensity = 1.85;
      sunLight.color.setHex(0xfff5e0);
      hemiLight.intensity = 0.9;
    } else if (elevation > -0.15) {
      const k = (elevation + 0.15) / 0.4;
      currentSky.copy(skyNight).lerp(skySunset, k);
      sunLight.intensity = 0.4 + k * 1.1;
      sunLight.color.setHex(0xfdba74);
      hemiLight.intensity = 0.35 + k * 0.45;
    } else {
      currentSky.copy(skyNight);
      sunLight.intensity = 0.25;
      sunLight.color.setHex(0x93c5fd);
      hemiLight.intensity = 0.3;
    }

    scene.background = currentSky;
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(currentSky);
    }

    const nightFactor = Math.max(0, Math.min(1, (-elevation + 0.15) * 2.2));
    starMat.opacity = nightFactor * 0.85;
    lampLights.forEach((pl) => {
      pl.intensity = nightFactor * 3.8;
    });
    lampBulbs.forEach((b) => {
      (b.material as THREE.MeshBasicMaterial).color.setHex(nightFactor > 0.3 ? 0xfef08a : 0x94a3b8);
    });
    windowMaterials.forEach((wm) => {
      wm.emissiveIntensity = nightFactor * 1.25;
    });
  };

  return {
    colliders,
    mice,
    bellMesh,
    fishMesh,
    scentTrailGroup,
    milkmanPos,
    milkmanMarker,
    strayCatPos,
    strayCatGroup,
    strayMarker,
    waterMesh,
    boatGroup,
    lampLights,
    lampBulbs,
    windowMaterials,
    sunLight,
    hemiLight,
    sunDisc,
    stars,
    updateDayNight,
  };
}
