import * as THREE from 'three';
import { ColliderBox, MouseEntity } from './types';
import { buildCatMesh } from './catMesh';
import { BREEDS } from './breeds';
import { addInkOutline, createToonMaterial } from './toon';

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
  cloudsGroup: THREE.Group;
  motes: THREE.Points;
  lampLights: THREE.PointLight[];
  lampBulbs: THREE.Mesh[];
  stringBulbs: THREE.Mesh[];
  windowMaterials: THREE.MeshToonMaterial[];
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  sunDisc: THREE.Mesh;
  stars: THREE.Points;
  updateDayNight: (t: number) => void;
}

function createCobbleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Warm sunlit sandy mortar
  ctx.fillStyle = '#a89376';
  ctx.fillRect(0, 0, 512, 512);

  const colors = ['#d9c7ad', '#cbb496', '#e0d1b8', '#bfa98d', '#d3be9f'];
  for (let y = 0; y < 512; y += 32) {
    const offset = (y / 32) % 2 === 0 ? 0 : 16;
    for (let x = -16; x < 512; x += 32) {
      ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
      ctx.strokeStyle = '#7c654d';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(x + offset + 2.5, y + 2.5, 27, 27, 6);
      ctx.fill();
      ctx.stroke();

      // Tiny painterly highlight stroke on top edge
      ctx.fillStyle = 'rgba(255,250,235,0.35)';
      ctx.fillRect(x + offset + 6, y + 5, 18, 3);
    }
  }

  // Occasional moss specks
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = 'rgba(104, 142, 72, 0.35)';
    ctx.beginPath();
    ctx.arc(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 4, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(14, 14);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function createPlasterTexture(baseHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  // Soft watercolor washes
  for (let i = 0; i < 45; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,248,230,0.12)' : 'rgba(130,85,50,0.08)';
    ctx.beginPath();
    ctx.arc(Math.random() * 256, Math.random() * 256, 18 + Math.random() * 34, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoofTileTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#b9552c';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 24) {
    for (let x = 0; x < 256; x += 28) {
      ctx.fillStyle = (x + y) % 56 === 0 ? '#cc6638' : '#b24f29';
      ctx.strokeStyle = '#6b2a14';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x + 1, y + 1, 26, 22, 6);
      ctx.fill();
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWoodTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9c6234';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? '#8c552b' : '#ab6d3c';
    ctx.fillRect(0, y, 256, 29);
    ctx.fillStyle = '#4e2c14';
    ctx.fillRect(0, y + 29, 256, 3);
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

function createCarpetTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9e2a2b';
  ctx.fillRect(0, 0, 128, 192);
  ctx.strokeStyle = '#e09f3e';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 108, 172);
  ctx.fillStyle = '#335c67';
  ctx.beginPath();
  ctx.moveTo(64, 38);
  ctx.lineTo(100, 96);
  ctx.lineTo(64, 154);
  ctx.lineTo(28, 96);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.arc(64, 96, 16, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMouseMesh(): THREE.Group {
  const g = new THREE.Group();
  const fur = createToonMaterial({ color: 0x8a827d });
  const pink = createToonMaterial({ color: 0xf4a9a8 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), fur);
  body.scale.set(0.85, 0.75, 1.35);
  body.position.y = 0.12;
  body.castShadow = true;
  addInkOutline(body, 1.07);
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
  const stringBulbs: THREE.Mesh[] = [];
  const windowMaterials: THREE.MeshToonMaterial[] = [];

  // Warm Ghibli Lighting
  const hemiLight = new THREE.HemisphereLight(0xfff4d6, 0x6c584c, 0.95);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffeec9, 1.65);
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

  // Sun Disc
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 20, 20),
    new THREE.MeshBasicMaterial({ color: 0xfff3b0 })
  );
  scene.add(sunDisc);

  // Fluffy Studio Ghibli Clouds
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

  // Stars for Night Sky
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(320 * 3);
  for (let i = 0; i < 320; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.44;
    const r = 70;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 8;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xfff8dc, size: 0.5, transparent: true, opacity: 0 });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // Golden Pollen / Sun Motes drifting over square
  const motesGeo = new THREE.BufferGeometry();
  const motesPos = new Float32Array(90 * 3);
  for (let i = 0; i < 90; i++) {
    motesPos[i * 3] = (Math.random() - 0.5) * 40;
    motesPos[i * 3 + 1] = 0.6 + Math.random() * 5.5;
    motesPos[i * 3 + 2] = (Math.random() - 0.5) * 40;
  }
  motesGeo.setAttribute('position', new THREE.BufferAttribute(motesPos, 3));
  const motes = new THREE.Points(
    motesGeo,
    new THREE.PointsMaterial({ color: 0xffe8a3, size: 0.14, transparent: true, opacity: 0.72 })
  );
  scene.add(motes);

  // Ground (Warm Painterly Cobblestones)
  const groundMat = createToonMaterial({ map: createCobbleTexture() });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(56, 56), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const woodMat = createToonMaterial({ map: createWoodTexture() });
  const roofTileTex = createRoofTileTexture();
  const roofMat = createToonMaterial({ map: roofTileTex });

  // Bosphorus Water (Painterly Teal)
  const waterMat = createToonMaterial({ color: 0x2b8ea8 });
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(56, 96, 24, 24), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(50, -0.25, 0);
  scene.add(waterMesh);

  // Quay Wall & Stone Bollards
  const quayMat = createToonMaterial({ color: 0xc8b89f });
  const quay = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 56), quayMat);
  quay.position.set(22, 0.1, 0);
  quay.receiveShadow = true;
  addInkOutline(quay, 1.02);
  scene.add(quay);

  for (let bz = -20; bz <= 20; bz += 8) {
    if (bz >= -4 && bz <= 2) continue;
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.7, 10), quayMat);
    bollard.position.set(22, 0.85, bz);
    bollard.castShadow = true;
    addInkOutline(bollard, 1.06);
    scene.add(bollard);
  }

  // Wooden Pier
  const pier = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.32, 4.6), woodMat);
  pier.position.set(25, 0.16, -1);
  pier.castShadow = true;
  pier.receiveShadow = true;
  addInkOutline(pier, 1.03);
  scene.add(pier);
  colliders.push({ minX: 22, maxX: 28, minZ: -3.25, maxZ: 1.25, minY: 0, maxY: 0.32 });

  // Fishing Boat moored beside pier
  const boatGroup = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.95, 3.2, 8, 12),
    createToonMaterial({ color: 0x9c4221 })
  );
  hull.rotation.x = Math.PI / 2;
  hull.scale.set(1.0, 1.0, 0.55);
  addInkOutline(hull, 1.04);
  boatGroup.add(hull);
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.9, 1.3),
    createToonMaterial({ color: 0xfaf0dc })
  );
  cabin.position.set(0, 0.6, -0.3);
  addInkOutline(cabin, 1.05);
  boatGroup.add(cabin);
  boatGroup.position.set(28.5, -0.05, 5.5);
  boatGroup.rotation.y = 0.25;
  scene.add(boatGroup);

  // Fresh Fish Crate on Pier
  const fishCrate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 1.1), woodMat);
  fishCrate.position.set(26.5, 0.6, -1);
  fishCrate.castShadow = true;
  addInkOutline(fishCrate, 1.05);
  scene.add(fishCrate);
  colliders.push({ minX: 25.95, maxX: 27.05, minZ: -1.55, maxZ: -0.45, minY: 0.32, maxY: 0.92 });

  const fishMesh = new THREE.Group();
  const fishBody = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.11, 0.34, 6, 10),
    createToonMaterial({ color: 0x38bdf8 })
  );
  fishBody.rotation.z = Math.PI / 2;
  addInkOutline(fishBody, 1.08);
  fishMesh.add(fishBody);
  const fishTail = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.15, 3),
    createToonMaterial({ color: 0x0284c7 })
  );
  fishTail.rotation.z = -Math.PI / 2;
  fishTail.position.x = -0.23;
  fishMesh.add(fishTail);
  fishMesh.position.set(26.5, 1.08, -1);
  scene.add(fishMesh);

  // Ottoman Buildings with Cumba Overhangs, Blue Shutters, Flower Boxes & Carpet
  const shutterMat = createToonMaterial({ color: 0x3d7a9e });
  const trimMat = createToonMaterial({ color: 0xf7ecd5 });
  const flowerMatPink = createToonMaterial({ color: 0xe86f8c });
  const foliageMat = createToonMaterial({ color: 0x5c8f4a });
  const carpetMat = createToonMaterial({ map: createCarpetTexture() });

  const addBuilding = (
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    plasterHex: string,
    hasCarpet = false
  ) => {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const wallMat = createToonMaterial({ map: createPlasterTexture(plasterHex) });
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    b.position.y = h / 2;
    b.castShadow = true;
    b.receiveShadow = true;
    addInkOutline(b, 1.018);
    group.add(b);

    // Wooden Cumba overhang
    const cumba = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, h * 0.42, d + 0.7), woodMat);
    cumba.position.y = h * 0.78;
    cumba.castShadow = true;
    addInkOutline(cumba, 1.022);
    group.add(cumba);

    // Terracotta Tiled Roof
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(w, d) * 0.78, 2.5, 4),
      roofMat
    );
    roof.position.y = h + 1.25;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    addInkOutline(roof, 1.025);
    group.add(roof);

    // Glowing Windows + Blue Shutters + Flower Boxes
    const winMat = createToonMaterial({
      color: 0x455a70,
      emissive: 0xffb347,
      emissiveIntensity: 0,
    });
    windowMaterials.push(winMat);

    [-w * 0.25, w * 0.25].forEach((wx) => {
      const wz = d / 2 + 0.36;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.72, 0.08), trimMat);
      frame.position.set(wx, h * 0.78, wz - 0.02);
      group.add(frame);

      const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.48, 0.12), winMat);
      win.position.set(wx, h * 0.78, wz);
      group.add(win);

      const shutL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.5, 0.1), shutterMat);
      shutL.position.set(wx - 0.76, h * 0.78, wz);
      group.add(shutL);

      const shutR = shutL.clone();
      shutR.position.x = wx + 0.76;
      group.add(shutR);

      // Flower box under window
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.26, 0.32), woodMat);
      box.position.set(wx, h * 0.78 - 0.92, wz + 0.12);
      group.add(box);
      [-0.35, 0, 0.35].forEach((fx) => {
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), fx === 0 ? flowerMatPink : foliageMat);
        fl.position.set(wx + fx, h * 0.78 - 0.72, wz + 0.15);
        group.add(fl);
      });
    });

    if (hasCarpet) {
      const carpet = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.0, 0.08), carpetMat);
      carpet.position.set(0, h * 0.42, d / 2 + 0.12);
      carpet.rotation.x = -0.06;
      addInkOutline(carpet, 1.04);
      group.add(carpet);
    }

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

  addBuilding(-20, -16, 10, 8, 10, '#f3d7b0', true);
  addBuilding(-20, 14, 10, 7.5, 12, '#eac09d', false);
  addBuilding(-8, 21, 14, 8, 8, '#f6e2be', true);
  addBuilding(10, 21, 12, 7, 8, '#e3ad86', false);

  // Galata Tower Landmark
  const towerMat = createToonMaterial({ map: createPlasterTexture('#c9ba9e') });
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.2, 19, 18), towerMat);
  tower.position.set(-22, 9.5, -2);
  tower.castShadow = true;
  addInkOutline(tower, 1.02);
  scene.add(tower);

  const towerGallery = new THREE.Mesh(new THREE.CylinderGeometry(3.35, 3.1, 0.85, 18), trimMat);
  towerGallery.position.set(-22, 17.5, -2);
  addInkOutline(towerGallery, 1.03);
  scene.add(towerGallery);

  const towerRoof = new THREE.Mesh(
    new THREE.ConeGeometry(3.45, 4.9, 18),
    createToonMaterial({ color: 0x4b5c6e })
  );
  towerRoof.position.set(-22, 21.45, -2);
  addInkOutline(towerRoof, 1.025);
  scene.add(towerRoof);
  colliders.push({ minX: -25, maxX: -19, minZ: -5, maxZ: 1, minY: 0, maxY: 19, isWall: true });

  // Lush Painterly Potted Trees (Clustered Ghibli Canopies!)
  const potMat = createToonMaterial({ color: 0xc2673d });
  const addTree = (tx: number, tz: number, isCypress = true) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.34, 0.62, 12), potMat);
    pot.position.set(tx, 0.31, tz);
    pot.castShadow = true;
    addInkOutline(pot, 1.05);
    scene.add(pot);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 1.3, 8), woodMat);
    trunk.position.set(tx, 1.05, tz);
    scene.add(trunk);

    const offsets = isCypress
      ? [
          [0, 2.0, 0, 0.72],
          [0, 2.7, 0, 0.58],
          [0, 3.3, 0, 0.42],
          [0.2, 2.3, 0.2, 0.45],
        ]
      : [
          [0, 2.4, 0, 0.9],
          [0.5, 2.1, 0.2, 0.68],
          [-0.45, 2.2, -0.25, 0.65],
        ];
    offsets.forEach(([ox, oy, oz, rad]) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(rad, 12, 10), foliageMat);
      puff.position.set(tx + ox, oy, tz + oz);
      puff.castShadow = true;
      addInkOutline(puff, 1.045);
      scene.add(puff);
    });
  };
  addTree(-4, -14, true);
  addTree(-14, -4, false);
  addTree(14, 14, true);
  addTree(1, 15, false);

  // Milkman Mehmet's Stall with Striped Awning
  const stallGroup = new THREE.Group();
  stallGroup.position.set(-10, 0, -8);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.1, 1.6), woodMat);
  counter.position.y = 0.55;
  counter.castShadow = true;
  addInkOutline(counter, 1.035);
  stallGroup.add(counter);

  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.18, 2.5),
    createToonMaterial({ map: createStripeTexture('#c84630', '#fbf0d9') })
  );
  awning.position.set(0, 2.75, 0.25);
  awning.rotation.x = 0.18;
  awning.castShadow = true;
  addInkOutline(awning, 1.03);
  stallGroup.add(awning);

  const jugMat = createToonMaterial({ color: 0xecf2f5 });
  [-0.95, -0.4, 0.85].forEach((jx) => {
    const jug = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 0.54, 12), jugMat);
    jug.position.set(jx, 1.37, 0.1);
    addInkOutline(jug, 1.07);
    stallGroup.add(jug);
  });

  // Mehmet NPC
  const mehmet = new THREE.Group();
  mehmet.position.set(0, 0, -1.1);
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.42, 1.15, 10),
    createToonMaterial({ color: 0xf8f0dc })
  );
  torso.position.y = 1.05;
  addInkOutline(torso, 1.05);
  mehmet.add(torso);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 12, 12),
    createToonMaterial({ color: 0xe8bc9a })
  );
  head.position.y = 1.85;
  addInkOutline(head, 1.06);
  mehmet.add(head);
  const fez = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.18, 0.2, 10),
    createToonMaterial({ color: 0x9e2a2b })
  );
  fez.position.y = 2.1;
  addInkOutline(fez, 1.06);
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

  // Parkour Crates & Balcony for Lost Bell
  const addCrate = (x: number, y: number, z: number, w: number, h: number, d: number, useWood = true) => {
    const mat = useWood ? woodMat : createToonMaterial({ color: 0xb4532a });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y + h / 2, z);
    m.castShadow = true;
    m.receiveShadow = true;
    addInkOutline(m, 1.03);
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
    createToonMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.25 })
  );
  addInkOutline(bellBody, 1.08);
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

  // Basement Courtyard
  const cellarMat = createToonMaterial({ color: 0x6b6058 });
  const cellarFloor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), createToonMaterial({ color: 0x4f4640 }));
  cellarFloor.rotation.x = -Math.PI / 2;
  cellarFloor.position.set(10, 0.02, -16);
  cellarFloor.receiveShadow = true;
  scene.add(cellarFloor);

  const addWall = (x: number, z: number, w: number, h: number, d: number) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cellarMat);
    wall.position.set(x, h / 2, z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    addInkOutline(wall, 1.02);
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

  // Ornate Ottoman Fountain (6, 10)
  const fountainBase = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.35, 0.8, 16), quayMat);
  fountainBase.position.set(6, 0.4, 10);
  fountainBase.castShadow = true;
  addInkOutline(fountainBase, 1.03);
  scene.add(fountainBase);

  const fountainPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 1.7, 12), trimMat);
  fountainPillar.position.set(6, 1.2, 10);
  addInkOutline(fountainPillar, 1.05);
  scene.add(fountainPillar);

  const fountainCap = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.45, 12), createToonMaterial({ color: 0x3d7a9e }));
  fountainCap.position.set(6, 2.2, 10);
  addInkOutline(fountainCap, 1.06);
  scene.add(fountainCap);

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

  // Streetlamps + Warm Festoon String Lights across Square
  const lampPositions: [number, number][] = [
    [-4, -4],
    [14, -6],
    [2, 12],
    [-12, 6],
    [19, 3],
  ];
  lampPositions.forEach(([lx, lz]) => {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.12, 4.2, 8),
      createToonMaterial({ color: 0x2c2520 })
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

    const pl = new THREE.PointLight(0xffb84d, 0, 18);
    pl.position.set(lx, 4.1, lz);
    scene.add(pl);
    lampLights.push(pl);
  });

  // Festoon string between (-4, 4.1, -4) and (14, 4.1, -6)
  const stringPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 10; i++) {
    const k = i / 10;
    const x = -4 + (14 - -4) * k;
    const z = -4 + (-6 - -4) * k;
    const y = 4.1 - Math.sin(k * Math.PI) * 0.9;
    stringPts.push(new THREE.Vector3(x, y, z));
    if (i > 0 && i < 10) {
      const sb = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffe8a3 })
      );
      sb.position.set(x, y - 0.1, z);
      scene.add(sb);
      stringBulbs.push(sb);
    }
  }
  const stringGeo = new THREE.BufferGeometry().setFromPoints(stringPts);
  scene.add(new THREE.Line(stringGeo, new THREE.LineBasicMaterial({ color: 0x3b2616 })));

  // Warm Ghibli Day/Night Updater
  const skyDay = new THREE.Color(0x9bd0e8);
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
      sunLight.intensity = 1.65;
      sunLight.color.setHex(0xfff1cc);
      hemiLight.intensity = 0.95;
      cloudMat.color.setHex(0xfffaf0);
    } else if (elevation > -0.15) {
      const k = (elevation + 0.15) / 0.4;
      currentSky.copy(skyNight).lerp(skySunset, k);
      sunLight.intensity = 0.45 + k * 1.05;
      sunLight.color.setHex(0xffbe7b);
      hemiLight.intensity = 0.4 + k * 0.45;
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
      pl.intensity = nightFactor * 4.0;
    });
    lampBulbs.forEach((b) => {
      (b.material as THREE.MeshBasicMaterial).color.setHex(nightFactor > 0.25 ? 0xffe885 : 0xcbd5e1);
    });
    stringBulbs.forEach((b) => {
      (b.material as THREE.MeshBasicMaterial).color.setHex(nightFactor > 0.15 ? 0xffd166 : 0xe5d5b7);
    });
    windowMaterials.forEach((wm) => {
      wm.emissiveIntensity = nightFactor * 1.15;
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
    cloudsGroup,
    motes,
    lampLights,
    lampBulbs,
    stringBulbs,
    windowMaterials,
    sunLight,
    hemiLight,
    sunDisc,
    stars,
    updateDayNight,
  };
}
