import { TAU, hash } from '../util.js';
import { surfaceY, ledgesIn, pipesIn, LEDGE_THICK } from '../game/sewer.js';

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
  for (const l of ledgesIn(v.x0, v.x1, S)) drawLedge(c, l, S);
}

function drawLedge(c, l, S) {
  const t = LEDGE_THICK * S;
  const w = l.x1 - l.x0;
  // 받침 기둥
  c.fillStyle = '#26332f';
  for (const k of [0.15, 0.85]) c.fillRect(l.x0 + w * k - S * 0.3, l.top + t, S * 0.6, S * 2.4);
  const body = c.createLinearGradient(0, l.top, 0, l.top + t);
  body.addColorStop(0, '#8a9488'); body.addColorStop(0.25, '#5e6a62'); body.addColorStop(1, '#3a443f');
  c.fillStyle = body;
  c.fillRect(l.x0, l.top, w, t);
  // 윗면 빛과 모서리
  c.fillStyle = 'rgba(220,235,220,.35)';
  c.fillRect(l.x0, l.top, w, S * 0.08);
  c.fillStyle = 'rgba(0,0,0,.35)';
  c.fillRect(l.x0, l.top + t - S * 0.1, w, S * 0.1);
  // 이끼와 흘러내린 물때
  const n = Math.max(2, Math.floor(w / (S * 1.6)));
  for (let i = 0; i < n; i++) {
    const x = l.x0 + (i + hash(i, l.x0 | 0, 5)) * (w / n);
    const len = S * (0.3 + hash(i, l.x0 | 0, 6) * 1.1);
    c.fillStyle = hash(i, l.x0 | 0, 7) < 0.6 ? 'rgba(70,140,60,.75)' : 'rgba(130,90,40,.6)';
    c.beginPath();
    c.moveTo(x - S * 0.25, l.top + t);
    c.quadraticCurveTo(x, l.top + t + len * 1.2, x + S * 0.25, l.top + t);
    c.fill();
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
