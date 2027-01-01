import * as THREE from 'three';
import { BreedConfig, CatParts } from './types';

export function buildCatMesh(breed: BreedConfig): CatParts {
  const root = new THREE.Group();
  root.scale.setScalar(breed.scale);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: breed.bodyColor,
    roughness: 0.78,
  });
  const pointMat = new THREE.MeshStandardMaterial({
    color: breed.pointColor,
    roughness: 0.78,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: breed.bellyColor,
    roughness: 0.82,
  });
  const noseMat = new THREE.MeshStandardMaterial({
    color: breed.noseColor,
    roughness: 0.5,
  });

  const body = new THREE.Group();
  root.add(body);

  // Torso
  const torsoGeo = new THREE.CapsuleGeometry(0.22, 0.52, 8, 12);
  torsoGeo.rotateX(Math.PI / 2);
  const torso = new THREE.Mesh(torsoGeo, bodyMat);
  torso.position.set(0, 0.38, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // Chest / Belly
  const chestGeo = new THREE.SphereGeometry(breed.fluffy ? 0.23 : 0.19, 10, 10);
  const chest = new THREE.Mesh(chestGeo, bellyMat);
  chest.position.set(0, 0.37, 0.24);
  chest.scale.set(0.95, 1.0, 0.9);
  chest.castShadow = true;
  body.add(chest);

  // Calico patches if applicable
  if (breed.isCalico) {
    const patch1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), pointMat);
    patch1.position.set(0.1, 0.45, -0.05);
    patch1.scale.set(0.8, 0.9, 1.2);
    body.add(patch1);

    const darkPatchMat = new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.8 });
    const patch2 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), darkPatchMat);
    patch2.position.set(-0.11, 0.44, 0.08);
    body.add(patch2);
  }

  // Head Group
  const head = new THREE.Group();
  head.position.set(0, 0.56, 0.38);
  body.add(head);

  const skullGeo = new THREE.SphereGeometry(0.2, 12, 12);
  const skull = new THREE.Mesh(skullGeo, breed.isVanPattern ? bodyMat : bodyMat);
  skull.scale.set(1.05, 0.95, 1.0);
  skull.castShadow = true;
  head.add(skull);

  // Face mask / points
  const muzzleMat = breed.id === 'ragdoll' ? pointMat : bellyMat;
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), muzzleMat);
  muzzle.position.set(0, -0.04, 0.16);
  muzzle.scale.set(1.1, 0.8, 0.85);
  head.add(muzzle);

  // Nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.035, 3), noseMat);
  nose.rotation.x = Math.PI / 2;
  nose.rotation.z = Math.PI;
  nose.position.set(0, -0.015, 0.235);
  head.add(nose);

  // Eyes
  const eyeGeo = new THREE.SphereGeometry(0.038, 8, 8);
  const pupilGeo = new THREE.SphereGeometry(0.02, 6, 6);
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0a0a0a });

  const eyeL = new THREE.Mesh(eyeGeo, new THREE.MeshStandardMaterial({ color: breed.eyeLeftColor, roughness: 0.2 }));
  eyeL.position.set(-0.08, 0.04, 0.165);
  const pupilL = new THREE.Mesh(pupilGeo, pupilMat);
  pupilL.position.set(0, 0, 0.025);
  eyeL.add(pupilL);
  head.add(eyeL);

  const eyeR = new THREE.Mesh(eyeGeo, new THREE.MeshStandardMaterial({ color: breed.eyeRightColor, roughness: 0.2 }));
  eyeR.position.set(0.08, 0.04, 0.165);
  const pupilR = new THREE.Mesh(pupilGeo, pupilMat);
  pupilR.position.set(0, 0, 0.025);
  eyeR.add(pupilR);
  head.add(eyeR);

  // Ears
  const earGeo = new THREE.ConeGeometry(0.075, 0.16, 4);
  const earMat = breed.id === 'ragdoll' || breed.isVanPattern ? pointMat : bodyMat;

  const earL = new THREE.Mesh(earGeo, earMat);
  earL.position.set(-0.12, 0.18, 0.02);
  earL.rotation.z = 0.28;
  earL.rotation.y = 0.2;
  earL.castShadow = true;
  head.add(earL);

  const earR = new THREE.Mesh(earGeo, earMat);
  earR.position.set(0.12, 0.18, 0.02);
  earR.rotation.z = -0.28;
  earR.rotation.y = -0.2;
  earR.castShadow = true;
  head.add(earR);

  // Maine Coon ear tufts
  if (breed.id === 'maine_coon') {
    const tuftGeo = new THREE.ConeGeometry(0.025, 0.07, 4);
    const tuftL = new THREE.Mesh(tuftGeo, bellyMat);
    tuftL.position.set(0, 0.09, 0);
    earL.add(tuftL);
    const tuftR = new THREE.Mesh(tuftGeo, bellyMat);
    tuftR.position.set(0, 0.09, 0);
    earR.add(tuftR);
  }

  // Mouth slot for carrying items (bell or fish)
  const mouthSlot = new THREE.Group();
  mouthSlot.position.set(0, -0.06, 0.26);
  head.add(mouthSlot);

  // Tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.44, -0.34);
  body.add(tail);

  const tailMat = breed.isVanPattern || breed.id === 'ragdoll' ? pointMat : bodyMat;
  const tailGeo = new THREE.CapsuleGeometry(breed.fluffy ? 0.065 : 0.045, 0.46, 6, 8);
  tailGeo.translate(0, 0.23, 0);
  const tailMesh = new THREE.Mesh(tailGeo, tailMat);
  tailMesh.rotation.x = -0.7;
  tailMesh.castShadow = true;
  tail.add(tailMesh);

  // Legs
  const makeLeg = (x: number, z: number) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(x, 0.28, z);
    const legGeo = new THREE.CapsuleGeometry(0.055, 0.22, 6, 8);
    legGeo.translate(0, -0.14, 0);
    const legMat = breed.id === 'ragdoll' ? pointMat : breed.id === 'tuxedo' ? bellyMat : bodyMat;
    const legMesh = new THREE.Mesh(legGeo, legMat);
    legMesh.castShadow = true;
    legGroup.add(legMesh);
    body.add(legGroup);
    return legGroup;
  };

  const legFL = makeLeg(-0.12, 0.24);
  const legFR = makeLeg(0.12, 0.24);
  const legBL = makeLeg(-0.12, -0.22);
  const legBR = makeLeg(0.12, -0.22);

  // Active player selection ring on ground
  const ringGeo = new THREE.RingGeometry(0.36, 0.44, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.75,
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
    legFL,
    legFR,
    legBL,
    legBR,
    mouthSlot,
    ring,
  };
}
