import { TAU, clamp } from '../util.js';

const AIM_HUE = 354;
const WARN_MARGIN = 46;

/** 조준선: 쏘기 전에 조준한 자리까지 선을 보여 준다. 쏠 때가 가까울수록 진해진다(월드 좌표에서 그림) */
export function drawAims(c, g) {
  const thin = 1 / g.cam.zoom;
  c.save();
  c.lineCap = 'round';
  for (const e of g.ents) {
    if (!(e.aimT > 0)) continue;
    const k = 1 - clamp(e.aimT / (e.aimFor || 1), 0, 1);
    c.strokeStyle = `hsl(${AIM_HUE} 100% 62% / ${0.25 + 0.6 * k})`;
    c.lineWidth = (1.5 + 3 * k) * thin;
    c.setLineDash([14 * thin, 10 * thin]);
    c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(e.aimX, e.aimY); c.stroke();
    c.setLineDash([]);
    const ring = g.refR() * (1.6 - 0.8 * k);
    c.beginPath(); c.arc(e.aimX, e.aimY, ring, 0, TAU); c.stroke();
  }
  c.restore();
}

/** 화면 밖에서 다가오는 전투기를 화면 가장자리에 미리 알린다(화면 좌표에서 그림) */
export function drawJetWarnings(c, g) {
  if (g.phase !== 'play') return;
  const { w, h } = g.view;
  const { cam } = g;
  for (const e of g.ents) {
    if (e.def.move !== 'strafe') continue;
    const sx = (e.x - cam.x) * cam.zoom;
    const sy = (e.y - cam.y) * cam.zoom;
    const off = Math.abs(sx) - w / 2;
    // 화면 밖에 있고 화면 쪽으로 오고 있을 때만
    if (off < 0 || Math.sign(sx) === Math.sign(e.dir)) continue;
    const side = Math.sign(sx);
    const x = w / 2 + side * (w / 2 - WARN_MARGIN);
    const y = clamp(h / 2 + sy, WARN_MARGIN, h - WARN_MARGIN);
    const pulse = 0.6 + 0.4 * Math.sin(g.time * 18);
    c.save();
    c.translate(x, y);
    c.shadowColor = `hsl(${AIM_HUE} 100% 55%)`; c.shadowBlur = 20;
    c.fillStyle = `hsl(${AIM_HUE} 100% 62% / ${pulse})`;
    c.beginPath(); c.moveTo(side * 22, 0); c.lineTo(-side * 14, -20); c.lineTo(-side * 14, 20); c.closePath(); c.fill();
    c.shadowBlur = 0;
    c.fillStyle = '#fff';
    c.font = '900 22px "Pretendard Variable", Pretendard, "Malgun Gothic", sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('!', -side * 2, 1);
    c.restore();
  }
}
