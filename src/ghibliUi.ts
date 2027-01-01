import { BreedId } from './types';
import plaqueUrl from './ui/plaque.webp';
import scrollUrl from './ui/scroll.webp';
import sundialUrl from './ui/sundial.webp';
import btnMeowUrl from './ui/btn_meow.webp';
import btnScentUrl from './ui/btn_scent.webp';
import btnPounceUrl from './ui/btn_pounce.webp';
import btnJumpUrl from './ui/btn_jump.webp';

export const UI_SPRITES = {
  plaque: plaqueUrl,
  scroll: scrollUrl,
  sundial: sundialUrl,
  btnMeow: btnMeowUrl,
  btnScent: btnScentUrl,
  btnPounce: btnPounceUrl,
  btnJump: btnJumpUrl,
};

export function getCatPortraitImg(id: BreedId, alt = ''): string {
  return `<img src="./portraits/${id}.jpg" alt="${alt}" draggable="false" />`;
}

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

  // Map expanded world [-60..40] centered around (-10, 0) -> canvas
  const toX = (wx: number) => cx + ((wx + 10) / 56) * (r * 0.92);
  const toY = (wz: number) => cy + (wz / 56) * (r * 0.92);

  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = '#efe0c2';
  ctx.fillRect(0, 0, w, h);

  // Roads
  ctx.strokeStyle = '#d7c099';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(toX(-50), toY(0));
  ctx.lineTo(toX(28), toY(0));
  ctx.moveTo(toX(0), toY(-48));
  ctx.lineTo(toX(0), toY(48));
  ctx.stroke();

  // Bosphorus water east of x=28
  ctx.fillStyle = '#6fb7ca';
  ctx.fillRect(toX(28), 0, w - toX(28), h);

  // Pier
  ctx.fillStyle = '#a06a38';
  ctx.fillRect(toX(28), toY(-2.2), toX(34.6) - toX(28), toY(2.2) - toY(-2.2));

  // Houses footprints
  ctx.fillStyle = '#c49a6c';
  ctx.strokeStyle = '#6b4829';
  ctx.lineWidth = 1;
  const drawBox = (x: number, z: number, bw: number, bd: number) => {
    const sx = (bw / 56) * r * 0.92;
    const sz = (bd / 56) * r * 0.92;
    ctx.fillRect(toX(x) - sx / 2, toY(z) - sz / 2, sx, sz);
    ctx.strokeRect(toX(x) - sx / 2, toY(z) - sz / 2, sx, sz);
  };
  [
    [-17.5, -7.0, 5.5, 5.5],
    [-1.5, -6.9, 5.5, 5.5],
    [5.6, -7.0, 5.2, 5.2],
    [22.0, -7.2, 5.5, 5.5],
    [-10.5, 8.5, 5.5, 5.5],
    [-1.2, 7.1, 5.5, 5.5],
    [4.1, 7.5, 5.2, 5.2],
    [15.6, 7.1, 5.5, 5.5],
    [22.2, 7.2, 5.2, 5.2],
    [-26, -18, 6.5, 6.5],
    [-24, 2, 5.8, 5.8],
    [-28, 22, 6.5, 6.5],
    [-44, -8, 6.8, 6.8],
    [-42, 16, 5.8, 5.8],
    [-18, -36, 6.5, 6.5],
    [4, -38, 6, 6],
    [18, 32, 5.8, 5.8],
    [-14, 38, 6.5, 6.5],
  ].forEach(([x, z, bw, bd]) => drawBox(x, z, bw, bd));

  // Cellar
  ctx.fillStyle = state.miceDone ? 'rgba(101, 163, 13, 0.35)' : 'rgba(180, 83, 9, 0.32)';
  ctx.fillRect(toX(10), toY(-22), toX(21) - toX(10), toY(-11) - toY(-22));

  // Fountain
  ctx.fillStyle = '#5ea5b8';
  ctx.beginPath();
  ctx.arc(toX(8.5), toY(6.5), 3, 0, Math.PI * 2);
  ctx.fill();

  const dot = (wx: number, wz: number, color: string) => {
    ctx.fillStyle = color;
    ctx.strokeStyle = '#3d2817';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(toX(wx), toY(wz), 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };

  if (!state.milkmanDone) {
    dot(state.hasBell ? -10.5 : -7.2, state.hasBell ? -8.8 : 8.5, '#38bdf8');
  }
  if (!state.recruitDone) {
    dot(state.hasFish ? 10.5 : 33.2, state.hasFish ? 6.8 : 0, '#4ade80');
  }
  if (!state.miceDone) {
    dot(15.5, -16.5, '#f97316');
  }

  const px = toX(state.playerX);
  const py = toY(state.playerZ);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(Math.atan2(Math.sin(state.playerYaw), -Math.cos(state.playerYaw)));
  ctx.fillStyle = '#d97706';
  ctx.strokeStyle = '#3d2817';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, -5.5);
  ctx.lineTo(4, 4);
  ctx.lineTo(0, 1.8);
  ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();

  ctx.strokeStyle = '#5c3d24';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#d9a441';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 2.2, 0, Math.PI * 2);
  ctx.stroke();
}
