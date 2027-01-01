import * as THREE from 'three';
import './style.css';
import { BREEDS, RECRUIT_BREEDS, STARTER_BREEDS } from './breeds';
import { buildCatMesh } from './catMesh';
import { buildIstanbulWorld } from './world';
import { BreedId, CatEntity, CatParts, ColliderBox, MissionProgress } from './types';
import { sfx } from './audio';
import { drawGhibliMinimap, getCatPortraitImg, GHIBLI_ICONS } from './ghibliUi';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

const app = document.getElementById('app')!;

app.innerHTML = `
  <div id="start-overlay" class="start-overlay">
    <div class="start-header">
      <div class="title-badge">Стамбул • Каракёй • 3D PoC</div>
      <h1>Когти Стамбула</h1>
    </div>

    <div class="start-bottom">
      <div class="preview-hint">👆 Свайпайте по кошке, чтобы рассмотреть породу в 3D</div>
      <div id="starter-grid" class="breed-grid"></div>
      <button id="start-btn" class="primary-btn">Начать приключение</button>
    </div>
  </div>

  <div id="recruit-overlay" class="overlay hidden">
    <div class="title-badge">Новый член стаи!</div>
    <h1>Выберите породу компаньона</h1>
    <p class="subtitle">Бродяга впечатлён вашей смелостью и готов вступить в стаю. Выберите породу и окрас:</p>
    <div id="recruit-grid" class="breed-grid"></div>
    <button id="recruit-confirm-btn" class="primary-btn">Принять в стаю</button>
  </div>

  <div id="victory-overlay" class="overlay hidden">
    <div class="title-badge">100% Контроля</div>
    <h1>Район Каракёй захвачен!</h1>
    <p class="subtitle">
      Ваша стая прогнала мышей из подвала, выручила молочника Мехмета и обрела новых друзей.
      В полной версии игры здесь откроется переход в Гранд-Базар и на крыши Галаты!
    </p>
    <button id="victory-continue-btn" class="primary-btn">Продолжить прогулку</button>
  </div>

  <div id="hud" style="display:none">
    <div class="hud-top">
      <div class="hud-left-stack">
        <div class="panel">
          <div class="district-row">
            <div id="sun-dial" class="sun-dial">☀️</div>
            <div>
              <div class="district-title">Каракёй: <span id="control-pct">0%</span></div>
              <div class="progress-bar"><div id="control-fill" class="progress-fill"></div></div>
            </div>
          </div>
          <div class="time-row">
            <span id="time-label">День</span>
            <button id="time-btn" class="mini-btn">⏩ Время</button>
            <button id="pack-mode-btn" class="mini-btn">Стая: За мной</button>
          </div>
        </div>
        <div id="minimap-wrap"><canvas id="minimap" width="120" height="120"></canvas></div>
      </div>

      <div class="panel missions-panel">
        <h4>Миссии района</h4>
        <div id="m-mice" class="mission-item"><span class="mission-check"></span><span>Зачистить подвал от мышей <span class="nowrap">(<span id="mice-count">0</span>/6)</span></span></div>
        <div id="m-milkman" class="mission-item"><span class="mission-check"></span><span>Помочь молочнику Мехмету (колокольчик на балконе)</span></div>
        <div id="m-recruit" class="mission-item"><span class="mission-check"></span><span>Принести рыбу с причала кошке у фонтана</span></div>
      </div>
    </div>

    <div id="pack-bar" class="pack-bar"></div>

    <div id="joystick-zone"><div id="joystick-knob"></div></div>

    <div class="actions-cluster">
      <button id="btn-scent" class="act-btn">${GHIBLI_ICONS.scent}<span>Чутьё</span></button>
      <button id="btn-meow" class="act-btn">${GHIBLI_ICONS.meow}<span>Мяу</span></button>
      <button id="btn-pounce" class="act-btn primary">${GHIBLI_ICONS.pounce}<span>Цап!</span></button>
      <button id="btn-jump" class="act-btn">${GHIBLI_ICONS.jump}<span>Прыжок</span></button>
    </div>
  </div>

  <div id="toast"></div>
`;

const toastEl = document.getElementById('toast')!;
let toastTimer: number | undefined;
function showToast(msg: string, ms = 3000) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), ms);
}

// Three.js Setup with ACES Filmic Tone Mapping
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x60a5fa, 0.01);

const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.1, 160);
const world = buildIstanbulWorld(scene);

// Live 3D Showcase Cat on Start Screen
let previewCatParts: CatParts | null = null;
let previewYaw = 0.45;
const previewPos = new THREE.Vector3(0, 0, 2);

function updateStartPreviewCat(breedId: BreedId) {
  if (previewCatParts) {
    scene.remove(previewCatParts.root);
  }
  previewCatParts = buildCatMesh(BREEDS[breedId]);
  previewCatParts.ring.visible = true;
  previewCatParts.root.position.copy(previewPos);
  previewCatParts.root.rotation.y = previewYaw;
  scene.add(previewCatParts.root);
}

function renderBreedGrid(
  containerId: string,
  breedIds: BreedId[],
  selectedId: BreedId,
  onSelect: (id: BreedId) => void
) {
  const container = document.getElementById(containerId)!;
  container.innerHTML = '';
  breedIds.forEach((id) => {
    const b = BREEDS[id];
    const card = document.createElement('div');
    card.className = `breed-card ${id === selectedId ? 'selected' : ''}`;
    card.innerHTML = `
      <div class="breed-portrait">${getCatPortraitImg(id, b.name)}</div>
      <div>
        <h3>${b.name}</h3>
        <div class="sub">${b.subtitle}</div>
        <div class="trait">${b.trait}</div>
      </div>
    `;
    card.onclick = () => {
      onSelect(id);
      renderBreedGrid(containerId, breedIds, id, onSelect);
    };
    container.appendChild(card);
  });
}

let selectedStarter: BreedId = 'ragdoll';
let selectedRecruit: BreedId = 'maine_coon';
updateStartPreviewCat(selectedStarter);
renderBreedGrid('starter-grid', STARTER_BREEDS, selectedStarter, (id) => {
  selectedStarter = id;
  updateStartPreviewCat(id);
});

// Game State
const pack: CatEntity[] = [];
let activeCatIndex = 0;
let packMode: 'follow' | 'hunt' = 'follow';
let timeOfDay = 0.48;
let scentActive = false;
let victoryShown = false;

const missions: MissionProgress = {
  miceCleared: 0,
  miceTotal: world.mice.length,
  miceDone: false,
  hasBell: false,
  milkmanDone: false,
  hasFish: false,
  recruitDone: false,
};

function spawnCat(breedId: BreedId, pos: THREE.Vector3, isPlayer: boolean, customName?: string): CatEntity {
  const breed = BREEDS[breedId];
  const parts = buildCatMesh(breed);
  parts.root.position.copy(pos);
  parts.ring.visible = isPlayer;
  scene.add(parts.root);

  const entity: CatEntity = {
    id: `cat-${pack.length + 1}`,
    name: customName || breed.name.split(' ')[1] || breed.name,
    breed,
    isPlayer,
    parts,
    position: pos.clone(),
    velocity: new THREE.Vector3(),
    rotationY: 0,
    onGround: true,
    animTime: Math.random() * 10,
    pounceCooldown: 0,
    carryingItem: null,
  };
  pack.push(entity);
  updatePackBar();
  return entity;
}

function switchActiveCat(index: number) {
  if (index < 0 || index >= pack.length) return;
  pack.forEach((c, i) => {
    c.isPlayer = i === index;
    c.parts.ring.visible = i === index;
  });
  activeCatIndex = index;
  sfx.meow(460 + index * 70);
  showToast(`Управление: ${pack[index].breed.name}`);
  updatePackBar();
}

function updatePackBar() {
  const bar = document.getElementById('pack-bar')!;
  bar.innerHTML = '';
  pack.forEach((cat, idx) => {
    const btn = document.createElement('button');
    btn.className = `cat-chip ${idx === activeCatIndex ? 'active' : ''}`;
    btn.innerHTML = `<span class="chip-ava">${getCatPortraitImg(cat.breed.id, cat.breed.name)}</span><span>${cat.breed.name}</span>`;
    btn.onclick = () => switchActiveCat(idx);
    bar.appendChild(btn);
  });
}

function updateMissionHUD() {
  document.getElementById('mice-count')!.textContent = String(missions.miceCleared);
  if (missions.miceDone) document.getElementById('m-mice')!.classList.add('done');
  if (missions.milkmanDone) document.getElementById('m-milkman')!.classList.add('done');
  if (missions.recruitDone) document.getElementById('m-recruit')!.classList.add('done');

  let pct = 0;
  pct += Math.round((missions.miceCleared / missions.miceTotal) * 35);
  if (missions.milkmanDone) pct += 35;
  if (missions.recruitDone) pct += 30;
  pct = Math.min(100, pct);

  document.getElementById('control-pct')!.textContent = `${pct}%`;
  document.getElementById('control-fill')!.style.width = `${pct}%`;

  if (pct >= 100 && !victoryShown) {
    victoryShown = true;
    sfx.chime();
    setTimeout(() => {
      document.getElementById('victory-overlay')!.classList.remove('hidden');
    }, 600);
  }
}

let gameStarted = false;
document.getElementById('start-btn')!.onclick = () => {
  if (previewCatParts) {
    scene.remove(previewCatParts.root);
    previewCatParts = null;
  }
  document.getElementById('start-overlay')!.classList.add('hidden');
  document.getElementById('hud')!.style.display = 'block';
  spawnCat(selectedStarter, previewPos.clone(), true);
  gameStarted = true;
  sfx.meow(540);
  showToast('Добро пожаловать в Каракёй! Изучите квартал и помогите жителям.', 4000);
};

document.getElementById('victory-continue-btn')!.onclick = () => {
  document.getElementById('victory-overlay')!.classList.add('hidden');
};

function openRecruitModal() {
  renderBreedGrid('recruit-grid', RECRUIT_BREEDS, selectedRecruit, (id) => (selectedRecruit = id));
  document.getElementById('recruit-overlay')!.classList.remove('hidden');
}

document.getElementById('recruit-confirm-btn')!.onclick = () => {
  document.getElementById('recruit-overlay')!.classList.add('hidden');
  world.strayCatGroup.visible = false;
  world.strayMarker.visible = false;
  const newCat = spawnCat(selectedRecruit, world.strayCatPos.clone(), false);
  missions.recruitDone = true;
  updateMissionHUD();
  sfx.chime();
  showToast(`${newCat.breed.name} вступил(а) в вашу стаю! Переключайтесь внизу экрана.`, 4000);
};

// Keyboard Input
const keys: Record<string, boolean> = {};
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Space') triggerJump();
  if (e.code === 'KeyE' || e.code === 'KeyF') triggerPounce();
  if (e.code === 'KeyQ') triggerMeow();
  if (e.code === 'Tab') {
    e.preventDefault();
    if (pack.length > 1) switchActiveCat((activeCatIndex + 1) % pack.length);
  }
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

// Virtual Joystick (Multi-touch independent)
const joyZone = document.getElementById('joystick-zone')!;
const joyKnob = document.getElementById('joystick-knob')!;
let joyVec = { x: 0, y: 0 };
let joyTouchId: number | null = null;

function handleJoyMove(clientX: number, clientY: number) {
  const rect = joyZone.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width / 2 - 22;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  joyVec.x = dx / maxR;
  joyVec.y = dy / maxR;
}

joyZone.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  joyTouchId = e.pointerId;
  joyZone.setPointerCapture(e.pointerId);
  handleJoyMove(e.clientX, e.clientY);
});
joyZone.addEventListener('pointermove', (e) => {
  if (e.pointerId === joyTouchId) {
    e.preventDefault();
    handleJoyMove(e.clientX, e.clientY);
  }
});
const resetJoy = (e: PointerEvent) => {
  if (e.pointerId === joyTouchId) {
    joyTouchId = null;
    joyVec = { x: 0, y: 0 };
    joyKnob.style.transform = 'translate(0px, 0px)';
  }
};
joyZone.addEventListener('pointerup', resetJoy);
joyZone.addEventListener('pointercancel', resetJoy);

// Camera Orbit (or Start Preview Rotation)
let camYaw = 0;
let camPitch = 0.42;
let camDragId: number | null = null;
let lastDragX = 0;
let lastDragY = 0;

renderer.domElement.addEventListener('pointerdown', (e) => {
  camDragId = e.pointerId;
  lastDragX = e.clientX;
  lastDragY = e.clientY;
});
window.addEventListener('pointermove', (e) => {
  if (e.pointerId === camDragId) {
    const dx = e.clientX - lastDragX;
    const dy = e.clientY - lastDragY;
    lastDragX = e.clientX;
    lastDragY = e.clientY;
    if (!gameStarted) {
      previewYaw += dx * 0.01;
    } else {
      camYaw -= dx * 0.007;
      camPitch = Math.max(0.15, Math.min(1.05, camPitch + dy * 0.005));
    }
  }
});
window.addEventListener('pointerup', (e) => {
  if (e.pointerId === camDragId) camDragId = null;
});

// Actions
function triggerJump() {
  if (!gameStarted || !pack[activeCatIndex]) return;
  const cat = pack[activeCatIndex];
  if (cat.onGround) {
    cat.velocity.y = 7.4 * cat.breed.jumpMultiplier;
    cat.onGround = false;
  }
}

function triggerMeow() {
  if (!gameStarted) return;
  sfx.meow(520);
  packMode = 'follow';
  document.getElementById('pack-mode-btn')!.textContent = 'Стая: За мной';
  showToast('Мяу! Стая собирается рядом.');
}

function attachCarriedItem(cat: CatEntity, item: 'bell' | 'fish') {
  cat.carryingItem = item;
  cat.parts.mouthSlot.clear();
  if (item === 'bell') {
    const b = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.2, 10),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 })
    );
    cat.parts.mouthSlot.add(b);
  } else {
    const f = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.06, 0.2, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.45 })
    );
    f.rotation.z = Math.PI / 2;
    cat.parts.mouthSlot.add(f);
  }
}

function catchMouse(mouseIndex: number) {
  const m = world.mice[mouseIndex];
  if (!m.alive) return;
  m.alive = false;
  m.mesh.visible = false;
  missions.miceCleared++;
  sfx.chime();
  if (missions.miceCleared >= missions.miceTotal) {
    missions.miceDone = true;
    showToast('Подвал полностью очищен от мышей! (+35% контроля)', 3500);
  } else {
    showToast(`Мышь поймана! (${missions.miceCleared}/${missions.miceTotal})`, 1800);
  }
  updateMissionHUD();
}

function triggerPounce() {
  if (!gameStarted || !pack[activeCatIndex]) return;
  const cat = pack[activeCatIndex];
  if (cat.pounceCooldown > 0) return;

  cat.pounceCooldown = 0.45;
  sfx.pounce();
  const forward = new THREE.Vector3(Math.sin(cat.rotationY), 0, Math.cos(cat.rotationY));
  cat.velocity.x += forward.x * 4.5;
  cat.velocity.z += forward.z * 4.5;
  if (cat.onGround) cat.velocity.y = 2.6;

  for (let i = 0; i < world.mice.length; i++) {
    const m = world.mice[i];
    if (m.alive && m.position.distanceTo(cat.position) < cat.breed.pounceRadius) {
      catchMouse(i);
      return;
    }
  }

  if (!missions.hasBell && !missions.milkmanDone && world.bellMesh.visible) {
    if (cat.position.distanceTo(world.bellMesh.position) < 2.2) {
      missions.hasBell = true;
      world.bellMesh.visible = false;
      attachCarriedItem(cat, 'bell');
      sfx.chime();
      showToast('Колокольчик найден! Отнесите его молочнику Мехмету.', 3500);
      return;
    }
  }

  if (missions.hasBell && !missions.milkmanDone && cat.position.distanceTo(world.milkmanPos) < 3.0) {
    missions.hasBell = false;
    missions.milkmanDone = true;
    cat.carryingItem = null;
    cat.parts.mouthSlot.clear();
    world.milkmanMarker.visible = false;
    world.scentTrailGroup.visible = false;
    scentActive = false;
    sfx.chime();
    showToast('Мехмет благодарит вас! (+35% контроля)', 3500);
    updateMissionHUD();
    return;
  }

  if (!missions.hasFish && !missions.recruitDone && world.fishMesh.visible) {
    if (cat.position.distanceTo(world.fishMesh.position) < 2.3) {
      missions.hasFish = true;
      world.fishMesh.visible = false;
      attachCarriedItem(cat, 'fish');
      sfx.chime();
      showToast('Свежая рыба взята! Отнесите её бродячей кошке у фонтана.', 3500);
      return;
    }
  }

  if (missions.hasFish && !missions.recruitDone && cat.position.distanceTo(world.strayCatPos) < 2.8) {
    missions.hasFish = false;
    cat.carryingItem = null;
    cat.parts.mouthSlot.clear();
    openRecruitModal();
    return;
  }

  if (!missions.hasBell && !missions.milkmanDone && cat.position.distanceTo(world.milkmanPos) < 3.0) {
    scentActive = true;
    world.scentTrailGroup.visible = true;
    showToast('Мехмет: «Ворона утащила мой колокольчик на балкон! Иди по золотому следу.»', 4000);
  } else if (!missions.hasFish && !missions.recruitDone && cat.position.distanceTo(world.strayCatPos) < 2.8) {
    showToast('Бродяга: «Принеси свежую рыбу с восточного причала, и я вступлю в твою стаю!»', 4000);
  }
}

// Bind Multi-Touch Action Buttons via pointerdown for simultaneous joystick + jump!
function bindTouchAction(id: string, fn: () => void) {
  const el = document.getElementById(id)!;
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    fn();
  });
}

bindTouchAction('btn-jump', triggerJump);
bindTouchAction('btn-pounce', triggerPounce);
bindTouchAction('btn-meow', triggerMeow);
bindTouchAction('btn-scent', () => {
  scentActive = !scentActive;
  world.scentTrailGroup.visible = scentActive && !missions.milkmanDone;
  showToast(scentActive ? 'Кошачье чутьё включено (след к колокольчику)' : 'Чутьё выключено', 2000);
});

document.getElementById('time-btn')!.onclick = () => {
  timeOfDay = (timeOfDay + 0.25) % 1;
  showToast('Время суток изменено', 1200);
};

document.getElementById('pack-mode-btn')!.onclick = () => {
  packMode = packMode === 'follow' ? 'hunt' : 'follow';
  document.getElementById('pack-mode-btn')!.textContent =
    packMode === 'follow' ? 'Стая: За мной' : 'Стая: Охота';
  showToast(packMode === 'hunt' ? 'Стая перешла в режим охоты!' : 'Стая следует за вами.');
};

// Collision & Ground Resolution
function moveAndCollide(cat: CatEntity, dt: number, colliders: ColliderBox[]) {
  const radius = 0.32;
  cat.velocity.y -= 20 * dt;

  cat.position.x += cat.velocity.x * dt;
  for (const box of colliders) {
    if (
      cat.position.x + radius > box.minX &&
      cat.position.x - radius < box.maxX &&
      cat.position.z + radius > box.minZ &&
      cat.position.z - radius < box.maxZ &&
      cat.position.y < box.maxY - 0.15 &&
      cat.position.y + 0.7 > box.minY
    ) {
      if (cat.velocity.x > 0) cat.position.x = box.minX - radius;
      else if (cat.velocity.x < 0) cat.position.x = box.maxX + radius;
    }
  }

  cat.position.z += cat.velocity.z * dt;
  for (const box of colliders) {
    if (
      cat.position.x + radius > box.minX &&
      cat.position.x - radius < box.maxX &&
      cat.position.z + radius > box.minZ &&
      cat.position.z - radius < box.maxZ &&
      cat.position.y < box.maxY - 0.15 &&
      cat.position.y + 0.7 > box.minY
    ) {
      if (cat.velocity.z > 0) cat.position.z = box.minZ - radius;
      else if (cat.velocity.z < 0) cat.position.z = box.maxZ + radius;
    }
  }

  cat.position.x = Math.max(-24, Math.min(27, cat.position.x));
  cat.position.z = Math.max(-24, Math.min(24, cat.position.z));

  if (cat.position.x > 21.8 && (cat.position.z < -3.1 || cat.position.z > 1.1)) {
    cat.position.x = 21.8;
  }

  cat.position.y += cat.velocity.y * dt;
  let groundY = 0;
  for (const box of colliders) {
    if (
      !box.isWall &&
      cat.position.x + radius * 0.6 > box.minX &&
      cat.position.x - radius * 0.6 < box.maxX &&
      cat.position.z + radius * 0.6 > box.minZ &&
      cat.position.z - radius * 0.6 < box.maxZ &&
      cat.position.y >= box.maxY - 0.45
    ) {
      groundY = Math.max(groundY, box.maxY);
    }
  }

  if (cat.position.y <= groundY) {
    cat.position.y = groundY;
    cat.velocity.y = 0;
    cat.onGround = true;
  } else {
    cat.onGround = false;
  }
}

function animateCatParts(parts: CatParts, animTime: number, speed: number, onGround: boolean) {
  const swing = Math.min(1, speed / 4) * 0.65;
  parts.legFL.rotation.x = Math.sin(animTime) * swing;
  parts.legBR.rotation.x = Math.sin(animTime) * swing;
  parts.legFR.rotation.x = -Math.sin(animTime) * swing;
  parts.legBL.rotation.x = -Math.sin(animTime) * swing;

  parts.tailSegments.forEach((seg, idx) => {
    seg.rotation.z = Math.sin(animTime * 0.7 - idx * 0.55) * (0.14 + idx * 0.08);
  });
  parts.head.rotation.x = onGround ? Math.sin(animTime * 0.5) * 0.04 : -0.2;
}

// Main Loop
let lastTime = performance.now();
const camTarget = new THREE.Vector3();

function animate(now: number) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  // Slow, atmospheric day/night cycle (~15 minutes for a full 24h cycle)
  timeOfDay = (timeOfDay + dt * 0.0011) % 1;
  world.updateDayNight(timeOfDay);

  const label = document.getElementById('time-label');
  const sunDial = document.getElementById('sun-dial');
  if (label && sunDial) {
    if (timeOfDay > 0.28 && timeOfDay < 0.7) {
      label.textContent = 'День';
      sunDial.textContent = '☀️';
      sunDial.style.background = 'linear-gradient(180deg, #bae6fd 65%, #fde68a 100%)';
    } else if (timeOfDay >= 0.7 && timeOfDay < 0.82) {
      label.textContent = 'Закат';
      sunDial.textContent = '🌅';
      sunDial.style.background = 'linear-gradient(180deg, #fdba74 50%, #7c2d12 100%)';
    } else if (timeOfDay >= 0.18 && timeOfDay <= 0.28) {
      label.textContent = 'Рассвет';
      sunDial.textContent = '🌄';
      sunDial.style.background = 'linear-gradient(180deg, #fed7aa 50%, #38bdf8 100%)';
    } else {
      label.textContent = 'Ночь';
      sunDial.textContent = '🌙';
      sunDial.style.background = 'linear-gradient(180deg, #0f172a 60%, #312e81 100%)';
    }
  }

  // Gentle boat bobbing, clouds drift, pollen motes & collectibles rotation
  const bob = Math.sin(now * 0.004) * 0.12;
  world.cloudsGroup.rotation.y += dt * 0.006;
  world.motes.rotation.y += dt * 0.025;
  world.motes.position.y = Math.sin(now * 0.001) * 0.25;
  world.boatGroup.position.y = -0.05 + Math.sin(now * 0.0018) * 0.08;
  world.boatGroup.rotation.z = Math.sin(now * 0.0015) * 0.04;
  world.bellMesh.rotation.y += dt * 2;
  world.bellMesh.position.y = 3.55 + bob;
  world.fishMesh.rotation.y += dt * 1.6;
  world.fishMesh.position.y = 1.08 + bob * 0.5;
  world.milkmanMarker.rotation.y += dt * 2;
  world.strayMarker.rotation.y += dt * 2;

  if (gameStarted && pack.length > 0) {
    const minimapEl = document.getElementById('minimap') as HTMLCanvasElement | null;
    if (minimapEl) {
      const p = pack[activeCatIndex];
      drawGhibliMinimap(minimapEl, {
        playerX: p.position.x,
        playerZ: p.position.z,
        playerYaw: p.rotationY,
        milkmanDone: missions.milkmanDone,
        miceDone: missions.miceDone,
        recruitDone: missions.recruitDone,
        hasBell: missions.hasBell,
        hasFish: missions.hasFish,
      });
    }
  }

  if (gameStarted && pack.length > 0) {
    const player = pack[activeCatIndex];

    let ix = joyVec.x;
    let iy = joyVec.y;
    if (keys['KeyW'] || keys['ArrowUp']) iy -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) iy += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) ix -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) ix += 1;

    const len = Math.hypot(ix, iy);
    if (len > 1) {
      ix /= len;
      iy /= len;
    }

    const baseSpeed = 6.2 * player.breed.speedMultiplier;
    if (len > 0.08) {
      // Camera-relative movement:
      // Camera is at player - camForward * dist, looking toward +camForward.
      // camForward = (sin(camYaw), cos(camYaw))
      // camRight = cross(camForward, up) = (-cos(camYaw), sin(camYaw))
      const fwdX = Math.sin(camYaw);
      const fwdZ = Math.cos(camYaw);
      const rightX = -Math.cos(camYaw);
      const rightZ = Math.sin(camYaw);

      const moveX = fwdX * -iy + rightX * ix;
      const moveZ = fwdZ * -iy + rightZ * ix;
      const moveAngle = Math.atan2(moveX, moveZ);

      player.velocity.x = Math.sin(moveAngle) * baseSpeed * Math.min(1, len);
      player.velocity.z = Math.cos(moveAngle) * baseSpeed * Math.min(1, len);

      let diff = moveAngle - player.rotationY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      player.rotationY += diff * Math.min(1, dt * 14);
    } else {
      player.velocity.x *= 0.78;
      player.velocity.z *= 0.78;
    }

    if (player.pounceCooldown > 0) player.pounceCooldown -= dt;
    moveAndCollide(player, dt, world.colliders);
    player.animTime += dt * (2.5 + Math.hypot(player.velocity.x, player.velocity.z) * 2.2);
    animateCatParts(player.parts, player.animTime, Math.hypot(player.velocity.x, player.velocity.z), player.onGround);
    player.parts.root.position.copy(player.position);
    player.parts.root.rotation.y = player.rotationY;

    // AI Pack Members
    pack.forEach((cat, idx) => {
      if (idx === activeCatIndex) return;
      let target = new THREE.Vector3(
        player.position.x - Math.sin(player.rotationY) * 1.6 + (idx % 2 === 0 ? 1.1 : -1.1),
        player.position.y,
        player.position.z - Math.cos(player.rotationY) * 1.6
      );

      let nearestMouseIdx = -1;
      let nearestDist = 14;
      if (packMode === 'hunt') {
        world.mice.forEach((m, mi) => {
          if (m.alive) {
            const d = m.position.distanceTo(cat.position);
            if (d < nearestDist) {
              nearestDist = d;
              nearestMouseIdx = mi;
            }
          }
        });
        if (nearestMouseIdx !== -1) {
          target = world.mice[nearestMouseIdx].position;
          if (nearestDist < 1.1) catchMouse(nearestMouseIdx);
        }
      }

      const dx = target.x - cat.position.x;
      const dz = target.z - cat.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.65) {
        const spd = Math.min(5.8 * cat.breed.speedMultiplier, dist * 2.2);
        cat.velocity.x = (dx / dist) * spd;
        cat.velocity.z = (dz / dist) * spd;
        cat.rotationY = Math.atan2(dx, dz);
      } else {
        cat.velocity.x *= 0.75;
        cat.velocity.z *= 0.75;
      }
      moveAndCollide(cat, dt, world.colliders);
      const spd = Math.hypot(cat.velocity.x, cat.velocity.z);
      cat.animTime += dt * (2.5 + spd * 2.2);
      animateCatParts(cat.parts, cat.animTime, spd, cat.onGround);
      cat.parts.root.position.copy(cat.position);
      cat.parts.root.rotation.y = cat.rotationY;
    });

    // Update Mice
    world.mice.forEach((m) => {
      if (!m.alive) return;
      m.wanderTimer -= dt;
      const distToPlayer = m.position.distanceTo(player.position);
      if (distToPlayer < 4.5) {
        m.wanderAngle = Math.atan2(m.position.x - player.position.x, m.position.z - player.position.z);
        m.wanderTimer = 0.5;
      } else if (m.wanderTimer <= 0) {
        m.wanderAngle += (Math.random() - 0.5) * 2.2;
        m.wanderTimer = 1 + Math.random() * 1.5;
      }
      const mSpd = distToPlayer < 4.5 ? 3.5 : 1.5;
      m.position.x += Math.sin(m.wanderAngle) * mSpd * dt;
      m.position.z += Math.cos(m.wanderAngle) * mSpd * dt;
      m.position.x = Math.max(4.8, Math.min(15.2, m.position.x));
      m.position.z = Math.max(-21.2, Math.min(-10.8, m.position.z));
      m.mesh.position.copy(m.position);
      m.mesh.rotation.y = m.wanderAngle;
    });

    // Third-person camera follow
    const camDist = 6.2;
    const targetCamPos = new THREE.Vector3(
      player.position.x - Math.sin(camYaw) * camDist * Math.cos(camPitch),
      player.position.y + 1.2 + Math.sin(camPitch) * camDist,
      player.position.z - Math.cos(camYaw) * camDist * Math.cos(camPitch)
    );
    camera.position.lerp(targetCamPos, Math.min(1, dt * 8));
    camTarget.lerp(new THREE.Vector3(player.position.x, player.position.y + 0.65, player.position.z), Math.min(1, dt * 10));
    camera.lookAt(camTarget);
  } else if (previewCatParts) {
    // Live 3D Showcase Camera on Start Screen
    if (camDragId === null) previewYaw += dt * 0.45;
    previewCatParts.root.rotation.y = previewYaw;
    animateCatParts(previewCatParts, now * 0.003, 0, true);
    camera.position.set(previewPos.x, previewPos.y + 1.05, previewPos.z + 2.35);
    camera.lookAt(previewPos.x, previewPos.y + 0.42, previewPos.z);
  }

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

requestAnimationFrame(animate);
