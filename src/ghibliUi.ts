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

  const toX = (wx: number) => cx + (wx / 30) * (r * 0.92);
  const toY = (wz: number) => cy + (wz / 30) * (r * 0.92);

  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = '#efe0c2';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#d7c099';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(toX(-16), toY(-10));
  ctx.lineTo(toX(20), toY(-10));
  ctx.moveTo(toX(0), toY(-18));
  ctx.lineTo(toX(0), toY(18));
  ctx.stroke();

  ctx.fillStyle = '#7bb4c4';
  ctx.fillRect(toX(21.5), 0, w - toX(21.5), h);

  ctx.fillStyle = '#a06a38';
  ctx.fillRect(toX(21.4), toY(-3.2), toX(27.6) - toX(21.4), toY(1.2) - toY(-3.2));

  ctx.fillStyle = '#c49a6c';
  ctx.strokeStyle = '#6b4829';
  ctx.lineWidth = 1.2;
  const drawBox = (x: number, z: number, bw: number, bd: number) => {
    ctx.fillRect(toX(x - bw / 2), toY(z - bd / 2), (bw / 30) * r * 0.92, (bd / 30) * r * 0.92);
    ctx.strokeRect(toX(x - bw / 2), toY(z - bd / 2), (bw / 30) * r * 0.92, (bd / 30) * r * 0.92);
  };
  drawBox(-18.5, -14.5, 8, 8);
  drawBox(-17.5, 12.0, 7, 7);
  drawBox(-7.5, 19.5, 8, 6);
  drawBox(8.5, 19.5, 8, 6);

  ctx.fillStyle = state.miceDone ? 'rgba(101, 163, 13, 0.35)' : 'rgba(180, 83, 9, 0.32)';
  ctx.fillRect(toX(4), toY(-22), toX(16) - toX(4), toY(-10) - toY(-22));
  ctx.strokeStyle = '#5c3d24';
  ctx.strokeRect(toX(4), toY(-22), toX(16) - toX(4), toY(-10) - toY(-22));

  ctx.fillStyle = '#5ea5b8';
  ctx.beginPath();
  ctx.arc(toX(6), toY(9), 4, 0, Math.PI * 2);
  ctx.fill();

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
    dot(state.hasBell ? -10 : -13.2, state.hasBell ? -6.2 : 11.6, '#38bdf8');
  }
  if (!state.recruitDone) {
    dot(state.hasFish ? 8.5 : 26.2, state.hasFish ? 9.2 : -1, '#4ade80');
  }
  if (!state.miceDone) {
    dot(10, -16, '#f97316');
  }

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
