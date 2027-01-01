import * as THREE from 'three';
import { BreedConfig, CatParts } from './types';
import { addInkOutline, createToonMaterial } from './toon';

function createFurTexture(baseHex: number, stripeHex: number, isTabby: boolean, isCalico?: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const baseColor = new THREE.Color(baseHex);
  const stripeColor = new THREE.Color(stripeHex);

  ctx.fillStyle = `#${baseColor.getHexString()}`;
  ctx.fillRect(0, 0, 256, 256);

  // Painterly watercolor fur brush strokes
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const alpha = 0.05 + Math.random() * 0.08;
    ctx.fillStyle = Math.random() > 0.45 ? `rgba(255,250,240,${alpha})` : `rgba(80,50,25,${alpha})`;
    ctx.fillRect(x, y, 2.5, 8);
  }

  if (isTabby) {
    ctx.strokeStyle = `#${stripeColor.getHexString()}`;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.55;
    for (let y = 14; y < 256; y += 30) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(85, y + 14, 170, y - 14, 256, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  if (isCalico) {
    ctx.fillStyle = `#${stripeColor.getHexString()}`;
    ctx.beginPath();
    ctx.arc(70, 80, 48, 0, Math.PI * 2);
    ctx.arc(195, 170, 54, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2b2826';
    ctx.beginPath();
    ctx.arc(180, 65, 44, 0, Math.PI * 2);
    ctx.arc(65, 195, 40, 0, Math.PI * 2);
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

  const bodyMat = createToonMaterial({ map: furTex });
  const pointMat = createToonMaterial({ color: breed.pointColor });
  const bellyMat = createToonMaterial({ color: breed.bellyColor });
  const innerEarMat = createToonMaterial({ color: 0xf4a9a8 });
  const noseMat = createToonMaterial({ color: breed.noseColor });

  const body = new THREE.Group();
  root.add(body);

  // Sculpted Torso with subtle ink outlines
  const rib = new THREE.Mesh(new THREE.SphereGeometry(0.215, 18, 14), bodyMat);
  rib.position.set(0, 0.38, 0.12);
  rib.scale.set(0.92, 0.96, 1.35);
  rib.castShadow = true;
  rib.receiveShadow = true;
  addInkOutline(rib, 1.04);
  body.add(rib);

  const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), bodyMat);
  haunch.position.set(0, 0.37, -0.16);
  haunch.scale.set(0.96, 0.98, 1.25);
  haunch.castShadow = true;
  haunch.receiveShadow = true;
  addInkOutline(haunch, 1.04);
  body.add(haunch);

  // Plush Chest / Ruff
  const chestSize = breed.fluffy ? 0.22 : 0.165;
  const chest = new THREE.Mesh(new THREE.SphereGeometry(chestSize, 16, 14), bellyMat);
  chest.position.set(0, 0.38, 0.28);
  chest.scale.set(0.92, 1.06, 0.88);
  chest.castShadow = true;
  addInkOutline(chest, 1.04);
  body.add(chest);

  // Neck
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115, 0.155, 0.22, 12),
    breed.fluffy ? bellyMat : bodyMat
  );
  neck.position.set(0, 0.49, 0.32);
  neck.rotation.x = 0.45;
  neck.castShadow = true;
  body.add(neck);

  // Expressive Head
  const head = new THREE.Group();
  head.position.set(0, 0.6, 0.41);
  body.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.195, 20, 16), bodyMat);
  skull.scale.set(1.08, 0.94, 1.0);
  skull.castShadow = true;
  addInkOutline(skull, 1.04);
  head.add(skull);

  // Cheek fluff
  const cheekScale = breed.fluffy ? 1.18 : 0.96;
  const cheekGeo = new THREE.SphereGeometry(0.088, 12, 12);
  const cheekL = new THREE.Mesh(cheekGeo, breed.id === 'ragdoll' ? pointMat : bellyMat);
  cheekL.position.set(-0.115, -0.04, 0.08);
  cheekL.scale.setScalar(cheekScale);
  head.add(cheekL);

  const cheekR = cheekL.clone();
  cheekR.position.x = 0.115;
  head.add(cheekR);

  // Ragdoll facial mask
  if (breed.id === 'ragdoll') {
    const mask = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), pointMat);
    mask.position.set(0, -0.02, 0.11);
    mask.scale.set(1.15, 0.85, 0.72);
    head.add(mask);
  }

  // Turkish Van auburn cap
  if (breed.isVanPattern) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 10), pointMat);
    cap.position.set(0, 0.1, -0.01);
    cap.scale.set(1.08, 0.68, 0.95);
    head.add(cap);
  }

  // Muzzle whisker pads + chin
  const muzzleMat = breed.id === 'ragdoll' ? bellyMat : bellyMat;
  const padGeo = new THREE.SphereGeometry(0.06, 12, 10);
  const padL = new THREE.Mesh(padGeo, muzzleMat);
  padL.position.set(-0.044, -0.048, 0.172);
  head.add(padL);
  const padR = padL.clone();
  padR.position.x = 0.044;
  head.add(padR);

  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), muzzleMat);
  chin.position.set(0, -0.088, 0.16);
  head.add(chin);

  // Pink triangular nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.03, 3), noseMat);
  nose.rotation.x = Math.PI / 2;
  nose.rotation.z = Math.PI;
  nose.position.set(0, -0.018, 0.225);
  head.add(nose);

  // Whiskers
  const whiskerMat = new THREE.LineBasicMaterial({ color: 0xfffaf0, transparent: true, opacity: 0.88 });
  [-1, 1].forEach((side) => {
    [-0.012, 0.012, 0.034].forEach((wy, idx) => {
      const pts = [
        new THREE.Vector3(side * 0.062, -0.042 + wy, 0.188),
        new THREE.Vector3(side * 0.24, -0.052 + wy + (idx - 1) * 0.022, 0.145),
      ];
      head.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), whiskerMat));
    });
  });

  // Large Expressive Ghibli Eyes
  const eyeGeo = new THREE.SphereGeometry(0.044, 14, 12);
  const pupilGeo = new THREE.SphereGeometry(0.026, 10, 10);
  const catchGeo = new THREE.SphereGeometry(0.011, 8, 8);
  const catchSmallGeo = new THREE.SphereGeometry(0.005, 6, 6);
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const makeEye = (x: number, colorHex: number) => {
    const irisMat = new THREE.MeshBasicMaterial({ color: colorHex });
    const eye = new THREE.Mesh(eyeGeo, irisMat);
    eye.position.set(x, 0.042, 0.16);
    addInkOutline(eye, 1.12, 0x2a1a0e);

    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.scale.set(0.72, 1.12, 0.7);
    pupil.position.set(0, 0, 0.028);
    eye.add(pupil);

    const c1 = new THREE.Mesh(catchGeo, catchMat);
    c1.position.set(0.012, 0.015, 0.04);
    eye.add(c1);

    const c2 = new THREE.Mesh(catchSmallGeo, catchMat);
    c2.position.set(-0.012, -0.01, 0.041);
    eye.add(c2);

    head.add(eye);
  };
  makeEye(-0.078, breed.eyeLeftColor);
  makeEye(0.078, breed.eyeRightColor);

  // Ears with brown ink outline + inner pink + Maine Coon tufts
  const earMat = breed.id === 'ragdoll' || breed.isVanPattern ? pointMat : bodyMat;
  const makeEar = (side: number) => {
    const earGroup = new THREE.Group();
    earGroup.position.set(side * 0.12, 0.15, 0.01);
    earGroup.rotation.z = -side * 0.25;
    earGroup.rotation.y = -side * 0.18;

    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.17, 6), earMat);
    outer.position.y = 0.065;
    outer.castShadow = true;
    addInkOutline(outer, 1.07);
    earGroup.add(outer);

    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.115, 6), innerEarMat);
    inner.position.set(0, 0.052, 0.022);
    earGroup.add(inner);

    if (breed.id === 'maine_coon') {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.085, 4), bellyMat);
      tuft.position.set(0, 0.175, 0);
      earGroup.add(tuft);
    }
    head.add(earGroup);
  };
  makeEar(-1);
  makeEar(1);

  const mouthSlot = new THREE.Group();
  mouthSlot.position.set(0, -0.065, 0.25);
  head.add(mouthSlot);

  // Plush Multi-Segment Tail
  const tailMat = breed.isVanPattern || breed.id === 'ragdoll' ? pointMat : bodyMat;
  const tail = new THREE.Group();
  tail.position.set(0, 0.43, -0.36);
  body.add(tail);

  const tailSegments: THREE.Group[] = [];
  let parentTail: THREE.Group = tail;
  const baseRadius = breed.fluffy ? 0.066 : 0.044;
  for (let i = 0; i < 3; i++) {
    const segGroup = new THREE.Group();
    if (i > 0) segGroup.position.set(0, 0.175, 0);
    const r = baseRadius * (1 - i * 0.16);
    const segMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(r, 0.14, 8, 10),
      i === 2 && breed.id === 'turkish_van' ? pointMat : tailMat
    );
    segMesh.position.y = 0.085;
    segMesh.castShadow = true;
    addInkOutline(segMesh, 1.07);
    segGroup.add(segMesh);
    segGroup.rotation.x = i === 0 ? -0.65 : 0.28;
    parentTail.add(segGroup);
    tailSegments.push(segGroup);
    parentTail = segGroup;
  }

  // Legs with Soft Paws
  const makeLeg = (x: number, z: number, isFront: boolean) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(x, 0.3, z);

    const legMat = breed.id === 'ragdoll' ? pointMat : breed.id === 'tuxedo' ? bellyMat : bodyMat;
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.17, 8, 10), legMat);
    upper.position.y = -0.11;
    upper.castShadow = true;
    addInkOutline(upper, 1.06);
    legGroup.add(upper);

    const pawMat = breed.id === 'tuxedo' || breed.id === 'turkish_van' ? bellyMat : legMat;
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), pawMat);
    paw.scale.set(0.95, 0.65, 1.25);
    paw.position.set(0, -0.25, isFront ? 0.025 : 0.02);
    paw.castShadow = true;
    addInkOutline(paw, 1.06);
    legGroup.add(paw);

    body.add(legGroup);
    return legGroup;
  };

  const legFL = makeLeg(-0.115, 0.22, true);
  const legFR = makeLeg(0.115, 0.22, true);
  const legBL = makeLeg(-0.12, -0.22, false);
  const legBR = makeLeg(0.12, -0.22, false);

  const ringGeo = new THREE.RingGeometry(0.36, 0.44, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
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
