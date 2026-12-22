import { TAU, hash } from '../util.js';
import { surfaceY, walkTop, pipesIn, WALK_THICK } from '../game/sewer.js';

/**
 * 하수구 지형: 물속 뒷벽의 배수관, 바닥의 진흙, 물 위의 콘크리트 턱(이끼와 녹물), 그리고 물.
 * 물은 생물 위에 반투명하게 덮어 물속에 있는 것처럼 보이게 한다.
 */
const view = (g) => {
  const hw = g.view.w / 2 / g.cam.zoom;
  const hh = g.view.h / 2 / g.cam.zoom;
  return { x0: g.cam.x - hw - 50, x1: g.cam.x + hw + 50, y0: g.cam.y - hh - 50, y1: g.cam.y + hh + 50 };
};

/** 배수관, 바닥, 턱(월드 좌표, 생물보다 먼저) */
export function drawSewerBack(c, g) {
  const S = g.geoR;
  const v = view(g);
  const surf = surfaceY(S);
  // 물속 뒷벽: 어두운 벽돌 줄눈
  const wall = c.createLinearGradient(0, surf, 0, 0);
  wall.addColorStop(0, '#16302a'); wall.addColorStop(1, '#0a1714');
  c.fillStyle = wall;
  c.fillRect(v.x0, surf, v.x1 - v.x0, -surf);
  c.strokeStyle = 'rgba(0,0,0,.25)';
  c.lineWidth = S * 0.06;
  c.beginPath();
  for (let y = surf + S; y < 0; y += S) { c.moveTo(v.x0, y); c.lineTo(v.x1, y); }
  c.stroke();
  for (const p of pipesIn(v.x0 - S * 3, v.x1 + S * 3, S)) {
    const r = p.r;
    c.fillStyle = '#2b3b36';
    c.beginPath(); c.arc(p.x, p.y, r * 1.22, 0, TAU); c.fill();
    c.strokeStyle = '#4d625b'; c.lineWidth = r * 0.14;
    c.beginPath(); c.arc(p.x, p.y, r * 1.1, 0, TAU); c.stroke();
    const hole = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    hole.addColorStop(0, '#000'); hole.addColorStop(0.7, '#020605'); hole.addColorStop(1, '#0d1a17');
    c.fillStyle = hole;
    c.beginPath(); c.arc(p.x, p.y, r, 0, TAU); c.fill();
    // 녹물 자국
    c.fillStyle = 'rgba(150,80,30,.35)';
    c.fillRect(p.x - r * 0.25, p.y + r * 1.15, r * 0.5, r * (0.6 + hash(p.i, 3) * 0.8));
  }
  // 바닥 진흙
  const mud = c.createLinearGradient(0, 0, 0, S * 6);
  mud.addColorStop(0, '#2a2a18'); mud.addColorStop(1, '#0b0b06');
  c.fillStyle = mud;
  c.fillRect(v.x0, 0, v.x1 - v.x0, Math.max(0, v.y1));
  c.fillStyle = 'rgba(90,90,50,.35)';
  for (let i = Math.floor(v.x0 / (S * 3)); i < v.x1 / (S * 3); i++) {
    c.beginPath(); c.ellipse(i * S * 3 + hash(i, 1) * S * 2, S * 0.15, S * (0.6 + hash(i, 2)), S * 0.18, 0, 0, TAU); c.fill();
  }
  drawCatwalk(c, v, S);
}

/** 철망 점검 통로: 격자 바닥, 난간, 벽에 박힌 받침대 */
function drawCatwalk(c, v, S) {
  const top = walkTop(S);
  const t = WALK_THICK * S;
  const gap = 4 * S;
  // 받침대(벽에서 비스듬히 받치는 쇠)
  c.strokeStyle = '#3c4a46';
  c.lineWidth = S * 0.16;
  c.beginPath();
  for (let x = Math.floor(v.x0 / gap) * gap; x < v.x1 + gap; x += gap) { c.moveTo(x, top + t); c.lineTo(x + S * 1.2, top + t + S * 1.4); }
  c.stroke();
  // 바닥 철판 옆면과 격자
  const side = c.createLinearGradient(0, top, 0, top + t);
  side.addColorStop(0, '#9aa59f'); side.addColorStop(1, '#4b5652');
  c.fillStyle = side;
  c.fillRect(v.x0, top, v.x1 - v.x0, t);
  c.strokeStyle = 'rgba(20,28,26,.7)';
  c.lineWidth = S * 0.05;
  c.beginPath();
  const cell = S * 0.35;
  for (let x = Math.floor(v.x0 / cell) * cell; x < v.x1; x += cell) { c.moveTo(x, top + S * 0.05); c.lineTo(x, top + t); }
  c.stroke();
  c.fillStyle = 'rgba(230,240,230,.45)';
  c.fillRect(v.x0, top, v.x1 - v.x0, S * 0.05);
  // 난간: 기둥과 손잡이 두 줄, 노란 안전 띠
  const rail = S * 1.1;
  c.strokeStyle = '#7c8782';
  c.lineWidth = S * 0.08;
  c.beginPath();
  for (let x = Math.floor(v.x0 / gap) * gap; x < v.x1 + gap; x += gap) { c.moveTo(x, top); c.lineTo(x, top - rail); }
  c.moveTo(v.x0, top - rail); c.lineTo(v.x1, top - rail);
  c.moveTo(v.x0, top - rail * 0.5); c.lineTo(v.x1, top - rail * 0.5);
  c.stroke();
  c.strokeStyle = 'rgba(240,200,40,.55)';
  c.lineWidth = S * 0.05;
  c.setLineDash([S * 0.4, S * 0.4]);
  c.beginPath(); c.moveTo(v.x0, top - rail); c.lineTo(v.x1, top - rail); c.stroke();
  c.setLineDash([]);
  // 통로에서 물로 떨어지는 물방울 자국과 이끼
  for (let i = Math.floor(v.x0 / (S * 2.2)); i < v.x1 / (S * 2.2); i++) {
    if (hash(i, 21) > 0.45) continue;
    const x = i * S * 2.2 + hash(i, 22) * S;
    const len = S * (0.2 + hash(i, 23) * 0.6);
    c.fillStyle = hash(i, 24) < 0.6 ? 'rgba(70,140,60,.7)' : 'rgba(130,90,40,.55)';
    c.beginPath(); c.moveTo(x - S * 0.15, top + t); c.quadraticCurveTo(x, top + t + len * 1.3, x + S * 0.15, top + t); c.fill();
  }
}

/** 물(생물 위에 덮는 반투명 층과 물결치는 표면) */
export function drawSewerWater(c, g) {
  const S = g.geoR;
  const v = view(g);
  const surf = surfaceY(S);
  const body = c.createLinearGradient(0, surf, 0, 0);
  body.addColorStop(0, 'rgba(60,140,100,.30)'); body.addColorStop(1, 'rgba(20,60,40,.45)');
  c.fillStyle = body;
  c.beginPath();
  c.moveTo(v.x0, 0);
  const step = S * 0.8;
  for (let x = v.x0; x <= v.x1 + step; x += step) c.lineTo(x, surf + Math.sin(x / (S * 3) + g.time * 1.6) * S * 0.12);
  c.lineTo(v.x1 + step, 0);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(170,240,200,.55)';
  c.lineWidth = S * 0.08;
  c.beginPath();
  for (let x = v.x0; x <= v.x1 + step; x += step) c.lineTo(x, surf + Math.sin(x / (S * 3) + g.time * 1.6) * S * 0.12);
  c.stroke();
  // 떠다니는 거품과 쓰레기
  c.fillStyle = 'rgba(210,230,200,.35)';
  for (let i = Math.floor(v.x0 / (S * 5)); i < v.x1 / (S * 5); i++) {
    const x = i * S * 5 + ((hash(i, 11) * S * 5 + g.time * S * 0.6) % (S * 5));
    c.beginPath(); c.ellipse(x, surf + S * 0.05, S * (0.2 + hash(i, 12) * 0.4), S * 0.07, 0, 0, TAU); c.fill();
  }
}
