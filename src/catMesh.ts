import * as THREE from 'three';
import { BreedConfig, CatParts } from './types';

function createFurTexture(baseHex: number, stripeHex: number, isTabby: boolean, isCalico?: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const baseColor = new THREE.Color(baseHex);
  const stripeColor = new THREE.Color(stripeHex);

  ctx.fillStyle = `#${baseColor.getHexString()}`;
  ctx.fillRect(0, 0, 256, 256);

  // Fine fur noise
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const alpha = 0.06 + Math.random() * 0.08;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    ctx.fillRect(x, y, 2, 6);
  }

  if (isTabby) {
    ctx.strokeStyle = `#${stripeColor.getHexString()}`;
    ctx.lineWidth = 10;
    ctx.globalAlpha = 0.45;
    for (let y = 16; y < 256; y += 34) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(85, y + 12, 170, y - 12, 256, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  if (isCalico) {
    ctx.fillStyle = `#${stripeColor.getHexString()}`;
    ctx.beginPath();
    ctx.arc(70, 80, 46, 0, Math.PI * 2);
    ctx.arc(195, 170, 52, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#27272a';
    ctx.beginPath();
    ctx.arc(180, 65, 42, 0, Math.PI * 2);
    ctx.arc(65, 195, 38, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildCatMesh(breed: BreedConfig): CatParts {
  const root = new THREE.Group();
  root.scale.setScalar(breed.scale);

  const isTabby = breed.id === 'maine_coon';
  const furTex = createFurTexture(breed.bodyColor, breed.pointColor, isTabby, breed.isCalico);

  const bodyMat = new THREE.MeshStandardMaterial({
    map: furTex,
    roughness: 0.72,
  });
  const pointMat = new THREE.MeshStandardMaterial({
    color: breed.pointColor,
    roughness: 0.72,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: breed.bellyColor,
    roughness: 0.78,
  });
  const innerEarMat = new THREE.MeshStandardMaterial({
    color: 0xf4a9a8,
    roughness: 0.65,
  });
  const noseMat = new THREE.MeshStandardMaterial({
    color: breed.noseColor,
    roughness: 0.35,
  });

  const body = new THREE.Group();
  root.add(body);

  // Sculpted Torso (ribcage + waist + haunches)
  const ribGeo = new THREE.SphereGeometry(0.21, 14, 12);
  const rib = new THREE.Mesh(ribGeo, bodyMat);
  rib.position.set(0, 0.38, 0.12);
  rib.scale.set(0.92, 0.96, 1.35);
  rib.castShadow = true;
  rib.receiveShadow = true;
  body.add(rib);

  const haunchGeo = new THREE.SphereGeometry(0.215, 14, 12);
  const haunch = new THREE.Mesh(haunchGeo, bodyMat);
  haunch.position.set(0, 0.37, -0.16);
  haunch.scale.set(0.96, 0.98, 1.25);
  haunch.castShadow = true;
  haunch.receiveShadow = true;
  body.add(haunch);

  // Chest / Ruff
  const chestSize = breed.fluffy ? 0.21 : 0.16;
  const chest = new THREE.Mesh(new THREE.SphereGeometry(chestSize, 12, 12), bellyMat);
  chest.position.set(0, 0.38, 0.28);
  chest.scale.set(0.9, 1.05, 0.85);
  chest.castShadow = true;
  body.add(chest);

  // Neck
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.15, 0.22, 10),
    breed.fluffy ? bellyMat : bodyMat
  );
  neck.position.set(0, 0.49, 0.32);
  neck.rotation.x = 0.45;
  neck.castShadow = true;
  body.add(neck);

  // Head Group
  const head = new THREE.Group();
  head.position.set(0, 0.59, 0.41);
  body.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.185, 16, 14), bodyMat);
  skull.scale.set(1.06, 0.94, 1.0);
  skull.castShadow = true;
  head.add(skull);

  // Cheek fluff
  const cheekScale = breed.fluffy ? 1.15 : 0.95;
  const cheekGeo = new THREE.SphereGeometry(0.085, 10, 10);
  const cheekL = new THREE.Mesh(cheekGeo, breed.id === 'ragdoll' ? pointMat : bellyMat);
  cheekL.position.set(-0.11, -0.04, 0.08);
  cheekL.scale.setScalar(cheekScale);
  head.add(cheekL);

  const cheekR = cheekL.clone();
  cheekR.position.x = 0.11;
  head.add(cheekR);

  // Turkish Van auburn cap between ears
  if (breed.isVanPattern) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), pointMat);
    cap.position.set(0, 0.1, -0.01);
    cap.scale.set(1.05, 0.65, 0.95);
    head.add(cap);
  }

  // Muzzle (two whisker pads + chin)
  const muzzleMat = breed.id === 'ragdoll' ? pointMat : bellyMat;
  const padGeo = new THREE.SphereGeometry(0.058, 10, 10);
  const padL = new THREE.Mesh(padGeo, muzzleMat);
  padL.position.set(-0.042, -0.048, 0.165);
  head.add(padL);
  const padR = padL.clone();
  padR.position.x = 0.042;
  head.add(padR);

  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), muzzleMat);
  chin.position.set(0, -0.085, 0.155);
  head.add(chin);

  // Nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.03, 3), noseMat);
  nose.rotation.x = Math.PI / 2;
  nose.rotation.z = Math.PI;
  nose.position.set(0, -0.02, 0.215);
  head.add(nose);

  // Whiskers
  const whiskerMat = new THREE.LineBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.75 });
  [-1, 1].forEach((side) => {
    [-0.01, 0.012, 0.03].forEach((wy, idx) => {
      const pts = [
        new THREE.Vector3(side * 0.06, -0.04 + wy, 0.18),
        new THREE.Vector3(side * 0.22, -0.05 + wy + (idx - 1) * 0.02, 0.14),
      ];
      const wGeo = new THREE.BufferGeometry().setFromPoints(pts);
      head.add(new THREE.Line(wGeo, whiskerMat));
    });
  });

  // Glossy Eyes with Catchlights
  const eyeGeo = new THREE.SphereGeometry(0.038, 12, 12);
  const pupilGeo = new THREE.SphereGeometry(0.022, 8, 8);
  const catchGeo = new THREE.SphereGeometry(0.008, 6, 6);
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x09090b });
  const catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const makeEye = (x: number, colorHex: number) => {
    const irisMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.12,
      metalness: 0.1,
    });
    const eye = new THREE.Mesh(eyeGeo, irisMat);
    eye.position.set(x, 0.038, 0.155);
    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.scale.set(0.65, 1.15, 0.7);
    pupil.position.set(0, 0, 0.024);
    eye.add(pupil);
    const catchlight = new THREE.Mesh(catchGeo, catchMat);
    catchlight.position.set(0.01, 0.012, 0.035);
    eye.add(catchlight);
    head.add(eye);
  };
  makeEye(-0.075, breed.eyeLeftColor);
  makeEye(0.075, breed.eyeRightColor);

  // Sculpted Ears + Inner Pink Shell + Optional Lynx Tufts
  const earMat = breed.id === 'ragdoll' || breed.isVanPattern ? pointMat : bodyMat;
  const makeEar = (side: number) => {
    const earGroup = new THREE.Group();
    earGroup.position.set(side * 0.115, 0.145, 0.01);
    earGroup.rotation.z = -side * 0.25;
    earGroup.rotation.y = -side * 0.18;

    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.16, 4), earMat);
    outer.position.y = 0.06;
    outer.castShadow = true;
    earGroup.add(outer);

    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.11, 4), innerEarMat);
    inner.position.set(0, 0.05, 0.018);
    earGroup.add(inner);

    if (breed.id === 'maine_coon') {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.075, 4), bellyMat);
      tuft.position.set(0, 0.16, 0);
      earGroup.add(tuft);
    }
    head.add(earGroup);
  };
  makeEar(-1);
  makeEar(1);

  // Mouth slot
  const mouthSlot = new THREE.Group();
  mouthSlot.position.set(0, -0.065, 0.24);
  head.add(mouthSlot);

  // Multi-segment Curved Tail
  const tailMat = breed.isVanPattern || breed.id === 'ragdoll' ? pointMat : bodyMat;
  const tail = new THREE.Group();
  tail.position.set(0, 0.43, -0.36);
  body.add(tail);

  const tailSegments: THREE.Group[] = [];
  let parentTail: THREE.Group = tail;
  const segCount = 3;
  const baseRadius = breed.fluffy ? 0.058 : 0.04;
  for (let i = 0; i < segCount; i++) {
    const segGroup = new THREE.Group();
    if (i > 0) segGroup.position.set(0, 0.17, 0);
    const r = baseRadius * (1 - i * 0.18);
    const segMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(r, 0.14, 6, 8),
      i === 2 && breed.id === 'turkish_van' ? pointMat : tailMat
    );
    segMesh.position.y = 0.085;
    segMesh.castShadow = true;
    segGroup.add(segMesh);
    segGroup.rotation.x = i === 0 ? -0.65 : 0.28;
    parentTail.add(segGroup);
    tailSegments.push(segGroup);
    parentTail = segGroup;
  }

  // Articulated Legs with Paws
  const makeLeg = (x: number, z: number, isFront: boolean) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(x, 0.3, z);

    const legMat = breed.id === 'ragdoll' ? pointMat : breed.id === 'tuxedo' ? bellyMat : bodyMat;
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.17, 6, 8), legMat);
    upper.position.y = -0.11;
    upper.castShadow = true;
    legGroup.add(upper);

    const pawMat = breed.id === 'tuxedo' || breed.id === 'turkish_van' ? bellyMat : legMat;
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 8), pawMat);
    paw.scale.set(0.95, 0.65, 1.25);
    paw.position.set(0, -0.25, isFront ? 0.025 : 0.02);
    paw.castShadow = true;
    legGroup.add(paw);

    body.add(legGroup);
    return legGroup;
  };

  const legFL = makeLeg(-0.115, 0.22, true);
  const legFR = makeLeg(0.115, 0.22, true);
  const legBL = makeLeg(-0.12, -0.22, false);
  const legBR = makeLeg(0.12, -0.22, false);

  // Active player selection ring on ground
  const ringGeo = new THREE.RingGeometry(0.36, 0.44, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.02;
  root.add(ring);

  return {
    root,
    body,
    head,
    tail,
    tailSegments,
    legFL,
    legFR,
    legBL,
    legBR,
    mouthSlot,
    ring,
  };
}
