import * as THREE from 'three';
import './style.css';
import { BREEDS, RECRUIT_BREEDS, STARTER_BREEDS } from './breeds';
import { AnimaPackBundle, AnimatedCatHandle, createAnimatedCat, loadAnimaPacks } from './animaCats';
import { buildIstanbulWorld, WorldObjects } from './world';
import { BreedId, CatEntity, ColliderBox, MissionProgress } from './types';
import { sfx } from './audio';
import { drawGhibliMinimap, getCatPortraitImg, UI_SPRITES } from './ghibliUi';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

const app = document.getElementById('app')!;

app.innerHTML = `
  <div id="loading-screen">
    <div class="loader-spinner"></div>
    <div style="font-size:18px;font-weight:700">Загружаем Стамбул и кошек…</div>
    <div style="font-size:12px;opacity:0.8;font-family:sans-serif">Готовим акварельный мир и стаю</div>
  </div>

  <!-- Ghibli Storybook Start Screen -->
  <div id="start-overlay" class="start-overlay hidden">
    <div class="start-banner-wrap">
      <div class="ribbon-banner"><h1>Выбери кошку</h1></div>
      <div class="start-sub-hint">Свайпайте по кошке, чтобы рассмотреть её в 3D</div>
    </div>

    <div class="storybook-bar">
      <div id="selected-trait-line" class="selected-trait-line"></div>
      <div class="storybook-row">
        <div id="starter-grid" class="medallions-group"></div>
        <button id="start-btn" class="wax-play-btn">ИГРАТЬ</button>
      </div>
    </div>
  </div>

  <!-- Companion Recruitment Modal -->
  <div id="recruit-overlay" class="overlay hidden">
    <div class="modal-box">
      <h2>Новый член стаи!</h2>
      <p>Бродяга впечатлён вашей смелостью. Выберите породу и окрас компаньона:</p>
      <div id="recruit-trait-line" class="selected-trait-line"></div>
      <div id="recruit-grid" class="recruit-medallions"></div>
      <button id="recruit-confirm-btn" class="wax-play-btn" style="width:120px;height:52px;border-radius:999px">Принять</button>
    </div>
  </div>

  <!-- Victory Modal -->
  <div id="victory-overlay" class="overlay hidden">
    <div class="modal-box">
      <h2>Каракёй ваш на 100%!</h2>
      <p>
        Ваша стая прогнала мышей из подвала, выручила молочника Мехмета и обрела нового друга.
        В полной версии здесь откроется путь в Гранд-Базар и на крыши Галаты!
      </p>
      <button id="victory-continue-btn" class="wax-play-btn" style="width:160px;height:50px;border-radius:999px">Гулять дальше</button>
    </div>
  </div>

  <!-- Minimalist Studio Ghibli In-Game HUD -->
  <div id="hud" style="display:none">
    <div class="hud-top">
      <div class="hud-tl">
        <div class="dial-map-row">
          <img id="sundial-img" class="sundial-sprite" src="${UI_SPRITES.sundial}" alt="Время суток" />
          <div id="minimap-wrap"><canvas id="minimap" width="120" height="120"></canvas></div>
        </div>
        <div class="district-ribbon">
          <span>Каракёй • <span id="control-pct">0%</span></span>
          <div class="progress-bar"><div id="control-fill" class="progress-fill"></div></div>
        </div>
      </div>

      <div class="hud-tr">
        <button id="quest-toggle-btn" class="quest-bookmark">
          <span class="pin"></span>
          <span id="quest-summary-text" class="quest-bookmark-text">Квест: Подвал от мышей (0/6)</span>
        </button>
        <div id="quest-drawer" class="quest-scroll-drawer hidden" style="background-image:url('${UI_SPRITES.scroll}')">
          <h4>Миссии района</h4>
          <div id="m-mice" class="mission-item"><span class="mission-check"></span><span>Подвал от мышей (<span id="mice-count">0</span>/6)</span></div>
          <div id="m-milkman" class="mission-item"><span class="mission-check"></span><span>Колокольчик Мехмета</span></div>
          <div id="m-recruit" class="mission-item"><span class="mission-check"></span><span>Рыба бродяге у фонтана</span></div>
          <div class="scroll-actions">
            <button id="time-btn" class="mini-btn">⏩ Время</button>
            <button id="pack-mode-btn" class="mini-btn">Стая: За мной</button>
          </div>
        </div>
      </div>
    </div>

    <div id="pack-bar" class="pack-tray"></div>

    <div id="joystick-zone"><div id="joystick-knob">🐾</div></div>

    <div class="actions-arc">
      <button id="btn-scent" class="sprite-btn"><img src="${UI_SPRITES.btnScent}" alt="Чутьё" /><span>ЧУТЬЁ</span></button>
      <button id="btn-meow" class="sprite-btn"><img src="${UI_SPRITES.btnMeow}" alt="Мяу" /><span>МЯУ</span></button>
      <button id="btn-jump" class="sprite-btn"><img src="${UI_SPRITES.btnJump}" alt="Прыжок" /><span>ПРЫЖОК</span></button>
      <button id="btn-pounce" class="sprite-btn"><img src="${UI_SPRITES.btnPounce}" alt="Цап!" /><span>ЦАП!</span></button>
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

// Renderer & Scene
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xfce7c4, 0.004);

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.08, 200);

// State
let animaBundle: AnimaPackBundle;
let world: WorldObjects;
let previewCat: AnimatedCatHandle | null = null;
let previewYaw = -Math.PI * 0.62;
const previewPos = new THREE.Vector3(-1.2, 0, 0.0);

let selectedStarter: BreedId = 'ragdoll';
let selectedRecruit: BreedId = 'maine_coon';

const pack: CatEntity[] = [];
const catHandles = new Map<string, AnimatedCatHandle>();
let activeCatIndex = 0;
let packMode: 'follow' | 'hunt' = 'follow';
let timeOfDay = 0.48;
let scentActive = false;
let victoryShown = false;
let gameStarted = false;
let assetsReady = false;

const missions: MissionProgress = {
  miceCleared: 0,
  miceTotal: 6,
  miceDone: false,
  hasBell: false,
  milkmanDone: false,
  hasFish: false,
  recruitDone: false,
};

function renderMedallionGrid(
  containerId: string,
  traitLineId: string,
  breedIds: BreedId[],
  selectedId: BreedId,
  onSelect: (id: BreedId) => void
) {
  const container = document.getElementById(containerId)!;
  const traitLine = document.getElementById(traitLineId)!;
  const selBreed = BREEDS[selectedId];
  traitLine.textContent = `${selBreed.name} — ${selBreed.trait}`;

  container.innerHTML = '';
  breedIds.forEach((id) => {
    const b = BREEDS[id];
    const btn = document.createElement('button');
    btn.className = `medallion-btn ${id === selectedId ? 'selected' : ''}`;
    btn.innerHTML = `
      <div class="medallion-ring">${getCatPortraitImg(id, b.name)}</div>
      <div class="medallion-ribbon">${b.name}</div>
    `;
    btn.onclick = () => {
      onSelect(id);
      renderMedallionGrid(containerId, traitLineId, breedIds, id, onSelect);
    };
    container.appendChild(btn);
  });
}

function updateStartPreviewCat(breedId: BreedId) {
  if (!assetsReady) return;
  if (previewCat) {
    previewCat.dispose();
    previewCat = null;
  }
  previewCat = createAnimatedCat(scene, animaBundle, BREEDS[breedId]);
}

function makeSelectionRing(): THREE.Mesh {
  const geo = new THREE.RingGeometry(0.36, 0.41, 28);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xfde68a,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.y = 0.02;
  return m;
}

function spawnCat(breedId: BreedId, pos: THREE.Vector3, isPlayer: boolean): CatEntity {
  const breed = BREEDS[breedId];
  const handle = createAnimatedCat(scene, animaBundle, breed);
  const ring = makeSelectionRing();
  ring.visible = isPlayer;
  ring.position.set(pos.x, pos.y + 0.02, pos.z);
  scene.add(ring);

  const carriedMesh = new THREE.Group();
  scene.add(carriedMesh);

  const id = `cat-${pack.length + 1}`;
  catHandles.set(id, handle);

  const entity: CatEntity = {
    id,
    name: breed.name,
    breed,
    isPlayer,
    group: handle.group,
    motion: handle.motion,
    ring,
    carriedMesh,
    position: pos.clone(),
    velocity: new THREE.Vector3(),
    rotationY: 0,
    onGround: true,
    jumpElapsed: 0,
    jumpDuration: 0.65,
    pounceCooldown: 0,
    pounceAnimTimer: 0,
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
    c.ring.visible = i === index;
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
    btn.className = `pack-portrait-btn ${idx === activeCatIndex ? 'active' : ''}`;
    btn.title = cat.breed.name;
    btn.innerHTML = getCatPortraitImg(cat.breed.id, cat.breed.name);
    btn.onclick = () => switchActiveCat(idx);
    bar.appendChild(btn);
  });
}

function updateMissionHUD() {
  document.getElementById('mice-count')!.textContent = String(missions.miceCleared);
  if (missions.miceDone) document.getElementById('m-mice')!.classList.add('done');
  if (missions.milkmanDone) document.getElementById('m-milkman')!.classList.add('done');
  if (missions.recruitDone) document.getElementById('m-recruit')!.classList.add('done');

  const summary = document.getElementById('quest-summary-text')!;
  if (!missions.miceDone) {
    summary.textContent = `Квест: Подвал (${missions.miceCleared}/6)`;
  } else if (!missions.milkmanDone) {
    summary.textContent = missions.hasBell ? 'Квест: Отдай колокольчик Мехмету' : 'Квест: Найди колокольчик';
  } else if (!missions.recruitDone) {
    summary.textContent = missions.hasFish ? 'Квест: Отдай рыбу бродяге' : 'Квест: Рыба с причала';
  } else {
    summary.textContent = 'Каракёй захвачен! (100%)';
  }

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

document.getElementById('quest-toggle-btn')!.onclick = () => {
  document.getElementById('quest-drawer')!.classList.toggle('hidden');
};

document.getElementById('start-btn')!.onclick = () => {
  if (!assetsReady) return;
  if (previewCat) {
    previewCat.dispose();
    previewCat = null;
  }
  document.getElementById('start-overlay')!.classList.add('hidden');
  document.getElementById('hud')!.style.display = 'block';
  spawnCat(selectedStarter, previewPos.clone(), true);
  gameStarted = true;
  sfx.meow(540);
  showToast('Добро пожаловать в Каракёй! Изучите улочки и помогите жителям.', 4000);
};

document.getElementById('victory-continue-btn')!.onclick = () => {
  document.getElementById('victory-overlay')!.classList.add('hidden');
};

function openRecruitModal() {
  renderMedallionGrid('recruit-grid', 'recruit-trait-line', RECRUIT_BREEDS, selectedRecruit, (id) => {
    selectedRecruit = id;
  });
  document.getElementById('recruit-overlay')!.classList.remove('hidden');
}

document.getElementById('recruit-confirm-btn')!.onclick = () => {
  document.getElementById('recruit-overlay')!.classList.add('hidden');
  world.strayCatVisible = false;
  world.strayCatHandle.dispose();
  world.strayMarker.visible = false;
  const newCat = spawnCat(selectedRecruit, world.strayCatPos.clone(), false);
  missions.recruitDone = true;
  updateMissionHUD();
  sfx.chime();
  showToast(`${newCat.breed.name} вступил(а) в стаю! Переключайтесь внизу экрана.`, 4000);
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

// Virtual Joystick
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

// Camera Orbit
let camYaw = Math.PI / 2; // Start facing East down the sunlit alley toward Bosphorus!
let camPitch = 0.16;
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
      camPitch = Math.max(0.1, Math.min(0.95, camPitch + dy * 0.005));
    }
  }
});
window.addEventListener('pointerup', (e) => {
  if (e.pointerId === camDragId) camDragId = null;
});

function triggerJump() {
  if (!gameStarted || !pack[activeCatIndex]) return;
  const cat = pack[activeCatIndex];
  if (cat.onGround) {
    const v0 = 7.6 * cat.breed.jumpMultiplier;
    cat.velocity.y = v0;
    cat.onGround = false;
    cat.jumpElapsed = 0;
    cat.jumpDuration = (2 * v0) / 20;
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
  cat.carriedMesh.clear();
  if (item === 'bell') {
    const b = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.18, 10),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.25 })
    );
    cat.carriedMesh.add(b);
  } else {
    const f = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.06, 0.18, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.3 })
    );
    f.rotation.z = Math.PI / 2;
    cat.carriedMesh.add(f);
  }
}

function catchMouse(mouseIndex: number) {
  const m = world.mice[mouseIndex];
  if (!m.alive) return;
  m.alive = false;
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

  cat.pounceCooldown = 0.48;
  cat.pounceAnimTimer = 0.42;
  sfx.pounce();
  const forward = new THREE.Vector3(Math.sin(cat.rotationY), 0, Math.cos(cat.rotationY));
  cat.velocity.x += forward.x * 4.4;
  cat.velocity.z += forward.z * 4.4;
  if (cat.onGround) {
    cat.velocity.y = 3.2;
    cat.onGround = false;
    cat.jumpElapsed = 0;
    cat.jumpDuration = 0.36;
  }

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
      updateMissionHUD();
      return;
    }
  }

  if (missions.hasBell && !missions.milkmanDone && cat.position.distanceTo(world.milkmanPos) < 3.0) {
    missions.hasBell = false;
    missions.milkmanDone = true;
    cat.carryingItem = null;
    cat.carriedMesh.clear();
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
      updateMissionHUD();
      return;
    }
  }

  if (missions.hasFish && !missions.recruitDone && cat.position.distanceTo(world.strayCatPos) < 2.8) {
    missions.hasFish = false;
    cat.carryingItem = null;
    cat.carriedMesh.clear();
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

const advanceTime = () => {
  timeOfDay = (timeOfDay + 0.25) % 1;
  showToast('Время суток изменено', 1200);
};
document.getElementById('time-btn')!.onclick = advanceTime;
document.getElementById('sundial-img')!.onclick = advanceTime;

document.getElementById('pack-mode-btn')!.onclick = () => {
  packMode = packMode === 'follow' ? 'hunt' : 'follow';
  document.getElementById('pack-mode-btn')!.textContent =
    packMode === 'follow' ? 'Стая: За мной' : 'Стая: Охота';
  showToast(packMode === 'hunt' ? 'Стая перешла в режим охоты!' : 'Стая следует за вами.');
};

function moveAndCollide(cat: CatEntity, dt: number, colliders: ColliderBox[]) {
  const radius = 0.34;
  cat.velocity.y -= 20 * dt;

  cat.position.x += cat.velocity.x * dt;
  for (const box of colliders) {
    if (
      cat.position.x + radius > box.minX &&
      cat.position.x - radius < box.maxX &&
      cat.position.z + radius > box.minZ &&
      cat.position.z - radius < box.maxZ &&
      cat.position.y < box.maxY - 0.15 &&
      cat.position.y + 0.65 > box.minY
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
      cat.position.y + 0.65 > box.minY
    ) {
      if (cat.velocity.z > 0) cat.position.z = box.minZ - radius;
      else if (cat.velocity.z < 0) cat.position.z = box.maxZ + radius;
    }
  }

  // Expanded 120m x 120m boundaries (x: -56..34, z: -56..56)
  cat.position.x = Math.max(-56, Math.min(34, cat.position.x));
  cat.position.z = Math.max(-56, Math.min(56, cat.position.z));

  if (cat.position.x > 27.4 && (cat.position.z < -2.0 || cat.position.z > 2.0)) {
    cat.position.x = 27.4;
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
    cat.jumpElapsed += dt;
  }
}

let lastTime = performance.now();
const camTarget = new THREE.Vector3();

function animate(now: number) {
  requestAnimationFrame(animate);
  if (!assetsReady) return;

  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const seconds = now / 1000;

  // Slow atmospheric day/night cycle (~15 min full cycle)
  timeOfDay = (timeOfDay + dt * 0.0011) % 1;
  world.updateDayNight(timeOfDay);

  const dialImg = document.getElementById('sundial-img') as HTMLImageElement | null;
  if (dialImg) {
    dialImg.style.transform = `rotate(${(timeOfDay - 0.5) * 360}deg)`;
  }

  const bob = Math.sin(now * 0.004) * 0.12;
  world.cloudsGroup.rotation.y += dt * 0.004;
  world.boatGroup.position.y = -0.15 + Math.sin(now * 0.0018) * 0.08;
  world.boatGroup.rotation.z = Math.sin(now * 0.0015) * 0.04;
  world.bellMesh.rotation.y += dt * 2;
  world.bellMesh.position.y = 2.9 + bob;
  world.fishMesh.rotation.y += dt * 1.6;
  world.fishMesh.position.y = 1.25 + bob * 0.5;
  world.milkmanMarker.rotation.y += dt * 2;
  world.strayMarker.rotation.y += dt * 2;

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

    const baseSpeed = 5.8 * player.breed.speedMultiplier;
    if (len > 0.08) {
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
    if (player.pounceAnimTimer > 0) player.pounceAnimTimer -= dt;
    moveAndCollide(player, dt, world.colliders);

    // Cozy street-level hero camera framing the cat, alley facades, and Bosphorus sky
    const camDist = 2.25;
    const targetCamPos = new THREE.Vector3(
      player.position.x - Math.sin(camYaw) * camDist * Math.cos(camPitch),
      player.position.y + 0.48 + Math.sin(camPitch) * camDist,
      player.position.z - Math.cos(camYaw) * camDist * Math.cos(camPitch)
    );
    camera.position.lerp(targetCamPos, Math.min(1, dt * 9));
    camTarget.lerp(
      new THREE.Vector3(
        player.position.x + Math.sin(camYaw) * 1.1,
        player.position.y + 0.46,
        player.position.z + Math.cos(camYaw) * 1.1
      ),
      Math.min(1, dt * 11)
    );
    camera.lookAt(camTarget);
    animaBundle.view.update(camera);

    const pHandle = catHandles.get(player.id)!;
    pHandle.updatePose({
      seconds,
      x: player.position.x,
      y: player.position.y,
      z: player.position.z,
      vx: player.velocity.x,
      vz: player.velocity.z,
      rotationY: player.rotationY,
      onGround: player.onGround,
      jumpPhase: player.jumpDuration > 0 ? player.jumpElapsed / player.jumpDuration : 0,
      pounceActive: player.pounceAnimTimer > 0,
      scale: player.breed.scale,
    });
    player.ring.position.set(player.position.x, player.position.y + 0.02, player.position.z);
    if (player.carryingItem) {
      player.carriedMesh.position.set(
        player.position.x + Math.sin(player.rotationY) * 0.48,
        player.position.y + 0.42,
        player.position.z + Math.cos(player.rotationY) * 0.48
      );
      player.carriedMesh.rotation.y = player.rotationY;
    }

    pack.forEach((cat, idx) => {
      if (idx === activeCatIndex) return;
      let target = new THREE.Vector3(
        player.position.x - Math.sin(player.rotationY) * 1.45 + (idx % 2 === 0 ? 0.95 : -0.95),
        player.position.y,
        player.position.z - Math.cos(player.rotationY) * 1.45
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
        const spd = Math.min(5.4 * cat.breed.speedMultiplier, dist * 2.2);
        cat.velocity.x = (dx / dist) * spd;
        cat.velocity.z = (dz / dist) * spd;
        cat.rotationY = Math.atan2(dx, dz);
      } else {
        cat.velocity.x *= 0.75;
        cat.velocity.z *= 0.75;
      }
      moveAndCollide(cat, dt, world.colliders);
      catHandles.get(cat.id)!.updatePose({
        seconds: seconds + idx * 1.7,
        x: cat.position.x,
        y: cat.position.y,
        z: cat.position.z,
        vx: cat.velocity.x,
        vz: cat.velocity.z,
        rotationY: cat.rotationY,
        onGround: cat.onGround,
        jumpPhase: 0,
        pounceActive: false,
        sitIdle: dist <= 0.65,
        scale: cat.breed.scale,
      });
    });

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
      const mSpd = distToPlayer < 4.5 ? 3.2 : 1.4;
      m.position.x += Math.sin(m.wanderAngle) * mSpd * dt;
      m.position.z += Math.cos(m.wanderAngle) * mSpd * dt;
      m.position.x = Math.max(10.8, Math.min(20.2, m.position.x));
      m.position.z = Math.max(-21.2, Math.min(-11.8, m.position.z));
    });
    world.updateMiceVisuals(seconds);

    if (world.strayCatVisible) {
      world.strayCatHandle.updatePose({
        seconds,
        x: world.strayCatPos.x,
        y: world.strayCatPos.y,
        z: world.strayCatPos.z,
        vx: 0,
        vz: 0,
        rotationY: -Math.PI / 3,
        onGround: true,
        jumpPhase: 0,
        pounceActive: false,
        sitIdle: true,
        scale: BREEDS.calico.scale,
      });
    }

    const minimapEl = document.getElementById('minimap') as HTMLCanvasElement | null;
    if (minimapEl) {
      drawGhibliMinimap(minimapEl, {
        playerX: player.position.x,
        playerZ: player.position.z,
        playerYaw: player.rotationY,
        milkmanDone: missions.milkmanDone,
        miceDone: missions.miceDone,
        recruitDone: missions.recruitDone,
        hasBell: missions.hasBell,
        hasFish: missions.hasFish,
      });
    }
  } else if (previewCat) {
    // Showcase camera framing the cat above the bottom storybook bar down the Ghibli alley toward Bosphorus!
    if (camDragId === null) previewYaw += dt * 0.28;
    camera.position.set(previewPos.x - 2.35, previewPos.y + 0.74, previewPos.z + 0.14);
    camera.lookAt(previewPos.x + 2.8, previewPos.y + 0.24, previewPos.z);
    animaBundle.view.update(camera);
    previewCat.updatePose({
      seconds,
      x: previewPos.x,
      y: previewPos.y,
      z: previewPos.z,
      vx: 0,
      vz: 0,
      rotationY: previewYaw,
      onGround: true,
      jumpPhase: 0,
      pounceActive: false,
      sitIdle: false,
      scale: BREEDS[selectedStarter].scale * 1.12,
    });
  }

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

async function boot() {
  try {
    animaBundle = await loadAnimaPacks();
    world = await buildIstanbulWorld(scene, animaBundle);
    assetsReady = true;

    updateStartPreviewCat(selectedStarter);
    renderMedallionGrid('starter-grid', 'selected-trait-line', STARTER_BREEDS, selectedStarter, (id) => {
      selectedStarter = id;
      updateStartPreviewCat(id);
    });

    document.getElementById('loading-screen')!.classList.add('hidden');
    document.getElementById('start-overlay')!.classList.remove('hidden');
  } catch (err) {
    console.error('Boot error:', err);
    document.getElementById('loading-screen')!.innerHTML =
      '<div style="color:#fca5a5;font-size:16px">Ошибка загрузки 3D-моделей. Обновите страницу.</div>';
  }
}

boot();
requestAnimationFrame(animate);
