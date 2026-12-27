/** 앞 화면: 부스러기와 무기, 먹물과 울음, 내 몸의 상처, 어둠과 빛, 옆줄 감각의 물결 */
import { darkness, shownDepth } from './world.js';

const SHADE_RES = 3;           // 어둠은 이만큼 작게 그려 늘린다
const RIPPLE = { reach: 9, period: 1.4 };

export function drawBits(c, bits, toScreen, ppm) {
  for (const b of bits) {
    const [x, y] = toScreen(b.x, b.y);
    c.fillStyle = `rgba(176,190,190,${Math.min(1, b.life) * 0.8})`;
    c.beginPath();
    c.ellipse(x, y, Math.max(0.8, b.r * ppm), Math.max(0.5, b.r * ppm * 0.55), b.spin + b.life, 0, Math.PI * 2);
    c.fill();
  }
}

export function drawWeapons(c, humans, toScreen, ppm) {
  for (const s of humans.shots) {
    const [x, y] = toScreen(s.x, s.y);
    if (s.kind === 'bullet') {
      const n = Math.hypot(s.vx, s.vy) || 1;
      c.strokeStyle = 'rgba(230,225,200,0.85)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - (s.vx / n) * 14, y - (s.vy / n) * 14);
      c.stroke();
    } else if (s.kind === 'charge') {
      c.fillStyle = '#4a4e50';
      c.fillRect(x - 5, y - 7, 10, 14);
    } else {
      c.save();
      c.translate(x, y);
      c.rotate(s.angle);
      c.fillStyle = '#5a6066';
      c.fillRect(-Math.max(12, 6 * ppm), -3, Math.max(12, 6 * ppm), 6);
      c.restore();
    }
  }
  for (const b of humans.blasts) {
    const [x, y] = toScreen(b.x, b.y);
    const r = b.r * ppm * (1.2 - b.life);
    const fill = c.createRadialGradient(x, y, 0, x, y, Math.max(1, r));
    fill.addColorStop(0, `rgba(240,232,210,${b.life * 0.8})`);
    fill.addColorStop(0.6, `rgba(200,205,200,${b.life * 0.3})`);
    fill.addColorStop(1, 'rgba(200,205,200,0)');
    c.fillStyle = fill;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
}

export function drawInk(c, inks, toScreen, ppm) {
  for (const k of inks) {
    const [x, y] = toScreen(k.x, k.y);
    const r = k.r * ppm * (1.1 - 0.25 * (k.life / k.total));
    const fill = c.createRadialGradient(x, y, 0, x, y, r);
    fill.addColorStop(0, `rgba(4,6,8,${Math.min(1, k.life) * 0.92})`);
    fill.addColorStop(1, 'rgba(4,6,8,0)');
    c.fillStyle = fill;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
}

export function drawRoars(c, roars, toScreen, ppm) {
  c.lineWidth = 3;
  for (const r of roars) {
    const [x, y] = toScreen(r.x, r.y);
    c.strokeStyle = `rgba(200,214,214,${r.life * 0.5})`;
    c.beginPath();
    c.arc(x, y, r.reach * ppm * (1 - r.life * 0.8), 0, Math.PI * 2);
    c.stroke();
  }
}

/** 상처: 살이 아니라 갑옷판이 긁히고 금 가고 깨진 자국. 몸의 정점을 따라 같이 휜다 */
export function drawWounds(c, player, mesh, at, scale) {
  if (!player.wounds.length) return;
  const body = mesh.bodyIndex;
  const len = Math.max(3, 0.05 * scale * mesh.rigW);
  c.lineCap = 'round';
  for (const w of player.wounds) {
    const i = body[Math.floor(w.u * body.length)];
    const x = at[0] + mesh.out[i * 2] * scale;
    const y = at[1] + mesh.out[i * 2 + 1] * scale;
    c.save();
    c.translate(x, y);
    c.rotate(w.turn);
    if (w.kind === 2) {
      c.fillStyle = 'rgba(16,18,20,0.75)';
      c.beginPath();
      c.moveTo(-len * 0.5, -len * 0.2);
      c.lineTo(len * 0.3, -len * 0.35);
      c.lineTo(len * 0.5, len * 0.15);
      c.lineTo(-len * 0.2, len * 0.3);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(205,210,205,0.55)';
      c.lineWidth = 1.2;
      c.stroke();
    } else if (w.kind === 1) {
      c.strokeStyle = 'rgba(20,22,24,0.85)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(-len * 0.6, 0);
      c.lineTo(-len * 0.2, len * 0.2);
      c.lineTo(len * 0.1, -len * 0.15);
      c.lineTo(len * 0.6, len * 0.1);
      c.stroke();
    } else {
      c.strokeStyle = 'rgba(214,218,212,0.6)';
      c.lineWidth = 1.2;
      for (let k = -1; k <= 1; k++) {
        c.beginPath();
        c.moveTo(-len * 0.5, k * len * 0.18);
        c.lineTo(len * 0.5, k * len * 0.18 - len * 0.12);
        c.stroke();
      }
    }
    c.restore();
  }
}

/** 어둠: 깊이에 따라 위아래로 짙어지는 막에 빛마다 구멍을 낸다. lights 는 화면 단위 { x, y, r, a } 또는 원뿔 { cone } */
export function drawDarkness(c, shade, { cam, view, lights }) {
  const s = shade.getContext('2d');
  const w = Math.ceil(view.w / SHADE_RES);
  const h = Math.ceil(view.h / SHADE_RES);
  if (shade.width !== w || shade.height !== h) Object.assign(shade, { width: w, height: h });
  s.setTransform(1 / SHADE_RES, 0, 0, 1 / SHADE_RES, 0, 0);
  s.globalCompositeOperation = 'copy';
  const top = cam.y - cam.h / 2;
  const fill = s.createLinearGradient(0, 0, 0, view.h);
  for (let i = 0; i <= 4; i++) {
    const y = top + (cam.h * i) / 4;
    fill.addColorStop(i / 4, `rgba(0,2,5,${y < 0 ? 0 : darkness(shownDepth(y))})`);
  }
  s.fillStyle = fill;
  s.fillRect(0, 0, view.w, view.h);
  s.globalCompositeOperation = 'destination-out';
  for (const l of lights) {
    if (l.cone) {
      const { x, y, angle, len, spread, a } = l;
      const beam = s.createRadialGradient(x, y, 0, x, y, len);
      beam.addColorStop(0, `rgba(0,0,0,${a})`);
      beam.addColorStop(1, 'rgba(0,0,0,0)');
      s.fillStyle = beam;
      s.beginPath();
      s.moveTo(x, y);
      s.arc(x, y, len, angle - spread, angle + spread);
      s.closePath();
      s.fill();
      continue;
    }
    const glow = s.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
    glow.addColorStop(0, `rgba(0,0,0,${l.a})`);
    glow.addColorStop(0.45, `rgba(0,0,0,${l.a * 0.7})`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    s.fillStyle = glow;
    s.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
  }
  c.drawImage(shade, 0, 0, view.w, view.h);
}

/** 옆줄 감각: 어둠 속에서 움직이는 것들의 물결이 느껴진다 */
export function drawRipples(c, creatures, player, toScreen, ppm, time) {
  c.lineWidth = 1.5;
  for (const k of creatures) {
    const dist = Math.hypot(k.x - player.x, k.y - player.y);
    const moving = Math.hypot(k.vx, k.vy) > k.speed * 0.2;
    if (!moving || dist > player.size * RIPPLE.reach || dist < player.size * 1.2) continue;
    const [x, y] = toScreen(k.x, k.y);
    const t = ((time + k.id * 0.37) % RIPPLE.period) / RIPPLE.period;
    c.strokeStyle = `rgba(170,196,200,${(1 - t) * 0.35})`;
    c.beginPath();
    c.arc(x, y, Math.max(4, k.size * ppm * (0.3 + t * 0.6)), 0, Math.PI * 2);
    c.stroke();
  }
}

export function drawFlash(c, view, color, amount) {
  if (amount <= 0) return;
  c.fillStyle = color.replace('A', String(amount));
  c.fillRect(0, 0, view.w, view.h);
}
