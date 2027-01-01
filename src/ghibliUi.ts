import { BreedId } from './types';

export function getCatPortraitImg(id: BreedId, alt = ''): string {
  return `<img src="./portraits/${id}.jpg" alt="${alt}" draggable="false" />`;
}

export const GHIBLI_ICONS = {
  meow: `<svg viewBox="0 0 40 40" width="28" height="28" xmlns="http://www.w3.org/2000/svg">
    <path d="M9 21 L11 10 L17 15 Q20 14 23 15 L29 10 L31 21 Q32 30 20 32 Q8 30 9 21Z" fill="#f3dfb8" stroke="#4a2e16" stroke-width="2" stroke-linejoin="round"/>
    <path d="M11 10 L16 15 L10 18Z M29 10 L24 15 L30 18Z" fill="#d9a66b" stroke="#4a2e16" stroke-width="1.2"/>
    <circle cx="15.5" cy="21" r="1.7" fill="#4a2e16"/>
    <circle cx="24.5" cy="21" r="1.7" fill="#4a2e16"/>
    <path d="M18.5 24 L21.5 24 L20 26Z" fill="#c97267"/>
    <path d="M16 27 Q18 29 20 26 Q22 29 24 27" fill="none" stroke="#4a2e16" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M33 14 Q37 17 34 22 M36 10 Q40 15 37 22" fill="none" stroke="#b45309" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`,
  scent: `<svg viewBox="0 0 40 40" width="28" height="28" xmlns="http://www.w3.org/2000/svg">
    <path d="M6 25 Q13 16 20 22 Q27 28 34 18" fill="none" stroke="#b45309" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M8 16 Q15 8 22 14 Q28 20 34 10" fill="none" stroke="#d97706" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M12 31 Q18 26 24 30 Q29 33 33 27" fill="none" stroke="#0284c7" stroke-width="2" stroke-linecap="round" opacity="0.75"/>
    <circle cx="34" cy="18" r="2.2" fill="#f59e0b"/>
  </svg>`,
  pounce: `<svg viewBox="0 0 40 40" width="28" height="28" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="20" cy="25" rx="8" ry="6.2" fill="#4a2e16"/>
    <ellipse cx="11" cy="16" rx="3.2" ry="3.8" fill="#4a2e16" transform="rotate(-18 11 16)"/>
    <ellipse cx="17" cy="12" rx="3.1" ry="3.9" fill="#4a2e16" transform="rotate(-6 17 12)"/>
    <ellipse cx="23.5" cy="12" rx="3.1" ry="3.9" fill="#4a2e16" transform="rotate(6 23.5 12)"/>
    <ellipse cx="29.5" cy="16" rx="3.2" ry="3.8" fill="#4a2e16" transform="rotate(18 29.5 16)"/>
  </svg>`,
  jump: `<svg viewBox="0 0 40 40" width="28" height="28" xmlns="http://www.w3.org/2000/svg">
    <path d="M9 28 Q16 14 27 16 L31 12 M27 16 L31 20" fill="none" stroke="#4a2e16" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M13 24 Q19 19 25 20" fill="none" stroke="#d97706" stroke-width="2" stroke-linecap="round"/>
    <path d="M7 33 Q20 29 33 33" fill="none" stroke="#7c5230" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="3 3"/>
  </svg>`,
};

export interface MinimapState {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  milkmanDone: boolean;
  miceDone: boolean;
  recruitDone: boolean;
  hasBell: boolean;
  hasFish: boolean;
}

export function drawGhibliMinimap(canvas: HTMLCanvasElement, state: MinimapState) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const r = w / 2 - 4;

  // Map world coordinates [-26..29] -> canvas
  const toX = (wx: number) => cx + (wx / 30) * (r * 0.92);
  const toY = (wz: number) => cy + (wz / 30) * (r * 0.92);

  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  // Warm parchment base
  ctx.fillStyle = '#efe0c2';
  ctx.fillRect(0, 0, w, h);

  // Subtle street wash
  ctx.strokeStyle = '#d7c099';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(toX(-16), toY(-10));
  ctx.lineTo(toX(20), toY(-10));
  ctx.moveTo(toX(0), toY(-18));
  ctx.lineTo(toX(0), toY(18));
  ctx.stroke();

  // Bosphorus water on east
  ctx.fillStyle = '#7bb4c4';
  ctx.fillRect(toX(22), 0, w - toX(22), h);

  // Wooden pier
  ctx.fillStyle = '#a06a38';
  ctx.fillRect(toX(22), toY(-3), toX(28) - toX(22), toY(1.5) - toY(-3));

  // Buildings footprints
  ctx.fillStyle = '#c49a6c';
  ctx.strokeStyle = '#6b4829';
  ctx.lineWidth = 1.2;
  const drawBox = (x: number, z: number, bw: number, bd: number) => {
    ctx.fillRect(toX(x - bw / 2), toY(z - bd / 2), (bw / 30) * r * 0.92, (bd / 30) * r * 0.92);
    ctx.strokeRect(toX(x - bw / 2), toY(z - bd / 2), (bw / 30) * r * 0.92, (bd / 30) * r * 0.92);
  };
  drawBox(-20, -16, 10, 10);
  drawBox(-20, 14, 10, 12);
  drawBox(-8, 21, 14, 8);
  drawBox(10, 21, 12, 8);

  // Basement zone
  ctx.fillStyle = state.miceDone ? 'rgba(101, 163, 13, 0.35)' : 'rgba(180, 83, 9, 0.32)';
  ctx.fillRect(toX(4), toY(-22), toX(16) - toX(4), toY(-10) - toY(-22));
  ctx.strokeStyle = '#5c3d24';
  ctx.strokeRect(toX(4), toY(-22), toX(16) - toX(4), toY(-10) - toY(-22));

  // Fountain
  ctx.fillStyle = '#5ea5b8';
  ctx.beginPath();
  ctx.arc(toX(6), toY(10), 4, 0, Math.PI * 2);
  ctx.fill();

  // Quest markers
  const dot = (wx: number, wz: number, color: string) => {
    ctx.fillStyle = color;
    ctx.strokeStyle = '#3d2817';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(toX(wx), toY(wz), 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };

  if (!state.milkmanDone) {
    dot(state.hasBell ? -10 : -15, state.hasBell ? -6.5 : 12.2, '#38bdf8');
  }
  if (!state.recruitDone) {
    dot(state.hasFish ? 9.2 : 26.5, state.hasFish ? 10.5 : -1, '#4ade80');
  }
  if (!state.miceDone) {
    dot(10, -16, '#f97316');
  }

  // Player arrow
  const px = toX(state.playerX);
  const py = toY(state.playerZ);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(Math.atan2(Math.sin(state.playerYaw), -Math.cos(state.playerYaw)));
  ctx.fillStyle = '#d97706';
  ctx.strokeStyle = '#3d2817';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(4.5, 4.5);
  ctx.lineTo(0, 2);
  ctx.lineTo(-4.5, 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();

  // Brass compass border
  ctx.strokeStyle = '#5c3d24';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#d9a441';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 2.5, 0, Math.PI * 2);
  ctx.stroke();
}
