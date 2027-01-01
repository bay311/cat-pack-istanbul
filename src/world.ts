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
  lampLights: THREE.PointLight[];
  lampBulbs: THREE.Mesh[];
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  updateDayNight: (t: number) => void;
}

function createCobbleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#5c5346';
  ctx.fillRect(0, 0, 256, 256);

  const colors = ['#786c5e', '#6b6054', '#857766', '#5e5449'];
  for (let y = 0; y < 256; y += 32) {
    const offset = (y / 32) % 2 === 0 ? 0 : 16;
    for (let x = -16; x < 256; x += 32) {
      ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
      ctx.beginPath();
      ctx.roundRect(x + offset + 2, y + 2, 28, 28, 5);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  return tex;
}

function createMouseMesh(): THREE.Group {
  const g = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: 0x71717a, roughness: 0.8 });
  const pink = new THREE.MeshStandardMaterial({ color: 0xf4a9a8, roughness: 0.6 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), fur);
  body.scale.set(0.85, 0.75, 1.35);
  body.position.y = 0.12;
  body.castShadow = true;
  g.add(body);

  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), pink);
  earL.position.set(-0.08, 0.22, 0.12);
  earL.scale.set(1, 1, 0.4);
  g.add(earL);

  const earR = earL.clone();
  earR.position.x = 0.08;
  g.add(earR);

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.008, 0.28, 5), pink);
  tail.rotation.x = Math.PI / 2.3;
  tail.position.set(0, 0.1, -0.26);
  g.add(tail);

  return g;
}

export function buildIstanbulWorld(scene: THREE.Scene): WorldObjects {
  const colliders: ColliderBox[] = [];
  const lampLights: THREE.PointLight[] = [];
  const lampBulbs: THREE.Mesh[] = [];

  // Lighting
  const hemiLight = new THREE.HemisphereLight(0xffeeb1, 0x3b2f2f, 0.8);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.6);
  sunLight.position.set(18, 28, 12);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 75;
  const d = 28;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  scene.add(sunLight);

  // Ground (Cobblestone Plaza)
  const groundMat = new THREE.MeshStandardMaterial({
    map: createCobbleTexture(),
    roughness: 0.9,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(52, 52), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Bosphorus Water (East side x > 22)
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0e7490,
    roughness: 0.2,
    metalness: 0.35,
  });
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(40, 80), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(42, -0.22, 0);
  scene.add(waterMesh);

  // Quay wall edge
  const quay = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.8, 52),
    new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 })
  );
  quay.position.set(22, 0.1, 0);
  quay.receiveShadow = true;
  scene.add(quay);

  // Wooden Pier
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.85 });
  const pier = new THREE.Mesh(new THREE.BoxGeometry(6, 0.3, 4.5), woodMat);
  pier.position.set(25, 0.15, -1);
  pier.castShadow = true;
  pier.receiveShadow = true;
  scene.add(pier);
  colliders.push({ minX: 22, maxX: 28, minZ: -3.25, maxZ: 1.25, minY: 0, maxY: 0.3 });

  // Fresh Fish Crate on Pier (for Companion Mission)
  const fishCrate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 1.1), woodMat);
  fishCrate.position.set(26.5, 0.6, -1);
  fishCrate.castShadow = true;
  scene.add(fishCrate);
  colliders.push({ minX: 25.95, maxX: 27.05, minZ: -1.55, maxZ: -0.45, minY: 0.3, maxY: 0.92 });

  const fishMesh = new THREE.Group();
  const fishBody = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.1, 0.32, 4, 8),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.4, roughness: 0.3 })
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
  fishMesh.position.set(26.5, 1.05, -1);
  scene.add(fishMesh);

  // Helper to add Istanbul buildings
  const addBuilding = (
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    roofColor = 0xb45309
  ) => {
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color, roughness: 0.85 })
    );
    b.position.set(x, h / 2, z);
    b.castShadow = true;
    b.receiveShadow = true;
    scene.add(b);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(w, d) * 0.72, 2.2, 4),
      new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.75 })
    );
    roof.position.set(x, h + 1.1, z);
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    scene.add(roof);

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

  // Perimeter Istanbul Houses
  addBuilding(-20, -16, 10, 8, 10, 0xf3d5b5);
  addBuilding(-20, 14, 10, 7, 12, 0xe6b89c, 0x9a3412);
  addBuilding(-8, 21, 14, 7.5, 8, 0xf6e4c1);
  addBuilding(10, 21, 12, 6.5, 8, 0xd99b78, 0x7c2d12);

  // Galata-inspired Tower Landmark
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(2.8, 3.1, 18, 16),
    new THREE.MeshStandardMaterial({ color: 0xc2b29b, roughness: 0.9 })
  );
  tower.position.set(-22, 9, -2);
  tower.castShadow = true;
  scene.add(tower);
  const towerRoof = new THREE.Mesh(
    new THREE.ConeGeometry(3.3, 4.5, 16),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 })
  );
  towerRoof.position.set(-22, 20.2, -2);
  scene.add(towerRoof);
  colliders.push({ minX: -25, maxX: -19, minZ: -5, maxZ: 1, minY: 0, maxY: 18, isWall: true });

  // Milkman Mehmet's Stall (-10, -8)
  const stallGroup = new THREE.Group();
  stallGroup.position.set(-10, 0, -8);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.1, 1.6), woodMat);
  counter.position.y = 0.55;
  counter.castShadow = true;
  stallGroup.add(counter);

  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.15, 2.4),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7 })
  );
  awning.position.set(0, 2.7, 0.2);
  awning.rotation.x = 0.18;
  awning.castShadow = true;
  stallGroup.add(awning);

  // Milk jugs
  const jugMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.3, roughness: 0.3 });
  [-0.9, -0.4, 0.8].forEach((jx) => {
    const jug = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.5, 10), jugMat);
    jug.position.set(jx, 1.35, 0.1);
    stallGroup.add(jug);
  });

  // Milkman Mehmet NPC
  const mehmet = new THREE.Group();
  mehmet.position.set(0, 0, -1.1);
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.4, 1.1, 10),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc })
  );
  torso.position.y = 1.05;
  mehmet.add(torso);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xe5b899 })
  );
  head.position.y = 1.82;
  mehmet.add(head);
  const fez = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.18, 0.2, 10),
    new THREE.MeshStandardMaterial({ color: 0x991b1b })
  );
  fez.position.y = 2.08;
  mehmet.add(fez);
  stallGroup.add(mehmet);

  scene.add(stallGroup);
  colliders.push({ minX: -11.8, maxX: -8.2, minZ: -8.8, maxZ: -7.2, minY: 0, maxY: 1.1 });

  const milkmanPos = new THREE.Vector3(-10, 0, -6.5);
  const milkmanMarker = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  milkmanMarker.position.set(-10, 2.7, -9.1);
  scene.add(milkmanMarker);

  // Parkour Crates & Balcony for Lost Bell (-15, 11)
  const addCrate = (x: number, y: number, z: number, w: number, h: number, d: number, color = 0xa16207) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color, roughness: 0.85 })
    );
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
  addCrate(-14.2, 0, 7.2, 1.8, 1.8, 1.8, 0x854d0e);
  addCrate(-14.8, 0, 9.5, 2.4, 2.7, 2.2, 0x713f12);
  // Balcony platform
  addCrate(-15, 2.8, 12.2, 4.2, 0.4, 3.2, 0x9a3412);

  // Lost Silver Bell on Balcony
  const bellMesh = new THREE.Group();
  const bellBody = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.34, 12),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.2 })
  );
  bellMesh.add(bellBody);
  bellMesh.position.set(-15, 3.55, 12.2);
  scene.add(bellMesh);

  // Golden Scent Trail from Milkman to Bell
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

  // Basement Courtyard ("Подвал") at x: 4..16, z: -22..-10
  const cellarMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.95 });
  const cellarFloor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), cellarMat);
  cellarFloor.rotation.x = -Math.PI / 2;
  cellarFloor.position.set(10, 0.02, -16);
  cellarFloor.receiveShadow = true;
  scene.add(cellarFloor);

  // Cellar walls with front doorway gap (x: 8.5..11.5)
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
  addWall(10, -22, 12.6, 3.2, 0.8); // Back
  addWall(4, -16, 0.8, 3.2, 12); // Left
  addWall(16, -16, 0.8, 3.2, 12); // Right
  addWall(6.2, -10, 4.4, 3.2, 0.8); // Front-left
  addWall(13.8, -10, 4.4, 3.2, 0.8); // Front-right

  // Cellar sign & lantern
  const cellarLight = new THREE.PointLight(0xf97316, 2.2, 14);
  cellarLight.position.set(10, 2.6, -16);
  scene.add(cellarLight);

  // 6 Mice inside Basement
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

  // Stone Fountain in Plaza (6, 10)
  const fountain = new THREE.Mesh(
    new THREE.CylinderGeometry(2.1, 2.3, 0.8, 12),
    new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.8 })
  );
  fountain.position.set(6, 0.4, 10);
  fountain.castShadow = true;
  scene.add(fountain);
  const fWater = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.1, 12), waterMat);
  fWater.position.set(6, 0.82, 10);
  scene.add(fWater);
  colliders.push({ minX: 4, maxX: 8, minZ: 8, maxZ: 12, minY: 0, maxY: 0.85 });

  // Stray Cat waiting by Fountain (9.2, 10.5)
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
  strayMarker.position.set(9.2, 1.4, 10.5);
  scene.add(strayMarker);

  // Streetlamps
  const lampPositions = [
    [-4, -4],
    [14, -6],
    [2, 12],
    [-12, 6],
    [19, 3],
  ];
  lampPositions.forEach(([lx, lz]) => {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.12, 4.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6 })
    );
    pole.position.set(lx, 2.1, lz);
    pole.castShadow = true;
    scene.add(pole);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    bulb.position.set(lx, 4.3, lz);
    scene.add(bulb);
    lampBulbs.push(bulb);

    const pl = new THREE.PointLight(0xfbbf24, 0, 16);
    pl.position.set(lx, 4.1, lz);
    scene.add(pl);
    lampLights.push(pl);
  });

  // Day/Night Cycle Updater
  const skyDay = new THREE.Color(0x7dd3fc);
  const skySunset = new THREE.Color(0xfb923c);
  const skyNight = new THREE.Color(0x0f172a);
  const currentSky = new THREE.Color();

  const updateDayNight = (t: number) => {
    // t in [0, 1): 0.25 = sunrise, 0.5 = noon, 0.75 = sunset, 0/1 = midnight
    const sunAngle = (t - 0.25) * Math.PI * 2;
    const elevation = Math.sin(sunAngle); // -1 at midnight, +1 at noon
    sunLight.position.set(Math.cos(sunAngle) * 28, Math.max(4, elevation * 30), 12);

    if (elevation > 0.25) {
      // Day
      currentSky.copy(skySunset).lerp(skyDay, Math.min(1, (elevation - 0.25) * 2));
      sunLight.intensity = 1.6;
      sunLight.color.setHex(0xfff5e0);
      hemiLight.intensity = 0.85;
    } else if (elevation > -0.15) {
      // Dawn / Sunset
      const k = (elevation + 0.15) / 0.4;
      currentSky.copy(skyNight).lerp(skySunset, k);
      sunLight.intensity = 0.4 + k * 0.9;
      sunLight.color.setHex(0xfdba74);
      hemiLight.intensity = 0.35 + k * 0.4;
    } else {
      // Night
      currentSky.copy(skyNight);
      sunLight.intensity = 0.22;
      sunLight.color.setHex(0x93c5fd);
      hemiLight.intensity = 0.28;
    }

    scene.background = currentSky;
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(currentSky);
    }

    const nightFactor = Math.max(0, Math.min(1, (-elevation + 0.15) * 2.2));
    lampLights.forEach((pl) => {
      pl.intensity = nightFactor * 3.2;
    });
    lampBulbs.forEach((b) => {
      (b.material as THREE.MeshBasicMaterial).color.setHex(nightFactor > 0.3 ? 0xfef08a : 0x94a3b8);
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
    lampLights,
    lampBulbs,
    sunLight,
    hemiLight,
    updateDayNight,
  };
}
