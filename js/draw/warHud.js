/**
 * 나라 지역의 화면 정보(캔버스에 직접 그린다): 왼쪽 위 체력과 대륙 진행, 가운데 위 나라 이름과 국력,
 * 아래 가운데 능력 넷(흡입과 응축탄 수, 뱉기, 잠수 쿨타임, 해일 분노), 화면 밖에서 올 미사일의 가장자리 경고.
 */
import { KAIJU, SUCK, DIVE, WAVE } from '../data/war.js';
import { hsl } from './pen.js';
import { canHide } from '../game/warKaiju.js';

const FONT = '"Pretendard Variable", Pretendard, "Malgun Gothic", sans-serif';
const SLOT = 72;
const GAP = 14;
/** 미사일 경고가 화면 가장자리에서 떨어진 거리(위는 국력 막대, 아래는 능력 칸을 피한다) */
const WARN_PAD = { side: 34, top: 90, bottom: SLOT + 60 };
const WARN_SIZE = 22;

/** 화면 밖에서 올 미사일: 들어올 쪽 가장자리에 깜빡이는 붉은 삼각형(쏘기 직전 빨라진다) */
function raidWarnings(c, g) {
  const { w, h } = g.view;
  const { x: cx, y: cy, zoom } = g.cam;
  for (const s of g.shots) {
    if (!s.def.raid || s.phase !== 'warn') continue;
    const sx = (s.x - cx) * zoom + w / 2;
    const sy = (s.y - cy) * zoom + h / 2;
    const x = Math.min(w - WARN_PAD.side, Math.max(WARN_PAD.side, sx));
    const y = Math.min(h - WARN_PAD.bottom, Math.max(WARN_PAD.top, sy));
    const a = Math.atan2(sy - y, sx - x);
    const late = s.age > s.def.warn - 0.6;
    const on = Math.sin(g.time * (late ? 40 : 18)) > -0.2;
    if (!on) continue;
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.fillStyle = hsl(s.def.hue, 100, 60, 0.9);
    c.strokeStyle = 'rgba(0,0,0,.6)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(WARN_SIZE, 0);
    c.lineTo(-WARN_SIZE * 0.6, -WARN_SIZE * 0.8);
    c.lineTo(-WARN_SIZE * 0.6, WARN_SIZE * 0.8);
    c.closePath();
    c.stroke();
    c.fill();
    c.restore();
    text(c, '!', x - Math.cos(a) * WARN_SIZE * 0.2, y - Math.sin(a) * WARN_SIZE * 0.2 + 7, 20, 'center');
  }
}

function bar(c, x, y, w, h, k, color) {
  c.fillStyle = 'rgba(0,0,0,.55)';
  c.beginPath(); c.roundRect(x, y, w, h, h / 2); c.fill();
  c.fillStyle = color;
  c.beginPath(); c.roundRect(x, y, Math.max(h, w * k), h, h / 2); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.25)';
  c.lineWidth = 1.5;
  c.beginPath(); c.roundRect(x, y, w, h, h / 2); c.stroke();
}

function text(c, s, x, y, size, align = 'left', color = '#fff', weight = 700) {
  c.font = `${weight} ${size}px ${FONT}`;
  c.textAlign = align;
  c.lineJoin = 'round';
  c.strokeStyle = 'rgba(0,0,0,.7)';
  c.lineWidth = 4;
  c.strokeText(s, x, y);
  c.fillStyle = color;
  c.fillText(s, x, y);
}

/** 능력 칸 하나. ready: 0~1(1이면 쓸 수 있음) */
function slot(c, x, y, name, key, ready, hue, extra) {
  const on = ready >= 1;
  c.fillStyle = on ? hsl(hue, 70, 18, 0.9) : 'rgba(10,10,18,.8)';
  c.beginPath(); c.roundRect(x, y, SLOT, SLOT, 16); c.fill();
  if (!on) {
    c.fillStyle = hsl(hue, 60, 40, 0.45);
    c.beginPath(); c.roundRect(x, y + SLOT * (1 - ready), SLOT, SLOT * ready, 16); c.fill();
  }
  c.strokeStyle = on ? hsl(hue, 100, 70) : 'rgba(255,255,255,.2)';
  c.lineWidth = on ? 3 : 1.5;
  c.beginPath(); c.roundRect(x, y, SLOT, SLOT, 16); c.stroke();
  text(c, name, x + SLOT / 2, y + SLOT / 2 + 2, 17, 'center', on ? '#fff' : 'rgba(255,255,255,.6)');
  text(c, key, x + SLOT / 2, y + SLOT - 9, 11, 'center', 'rgba(255,255,255,.6)', 600);
  extra?.();
}

export function drawWarHud(c, g) {
  const { w, h } = g.view;
  const k = g.k;
  const hue = g.spec.hue;
  // 등장 연출 동안은 화면 정보를 감춘다
  if (g.phase === 'intro') return;
  raidWarnings(c, g);
  // 체력과 대륙 진행
  text(c, `${g.continent.name} ${g.nationIndex + 1}/${g.continent.nations.length}`, 28, 38, 18);
  bar(c, 28, 50, 260, 14, Math.max(0, k.hp) / KAIJU.hp, hsl(hue, 90, 55));
  // 나라와 국력
  const n = g.nation;
  if (n) {
    const bw = Math.min(460, w * 0.4);
    text(c, n.def.name, w / 2, 34, 20, 'center');
    bar(c, w / 2 - bw / 2, 44, bw, 12, n.power / n.max, hsl(n.def.hue, 85, 55));
  }
  // 능력
  const total = SLOT * 4 + GAP * 3;
  const x0 = w / 2 - total / 2;
  const y = h - SLOT - 24;
  slot(c, x0, y, '흡입', '좌클릭', 1, hue, () => {
    for (let i = 0; i < SUCK.stockMax; i++) {
      c.fillStyle = i < k.stock ? hsl(hue, 100, 70) : 'rgba(255,255,255,.18)';
      c.beginPath(); c.arc(x0 + 12 + i * 9.6, y - 9, 3.6, 0, Math.PI * 2); c.fill();
    }
  });
  slot(c, x0 + SLOT + GAP, y, k.stock > 0 ? '응축탄' : '물줄기', '우클릭', k.spitT <= 0 ? 1 : 0, hue);
  slot(c, x0 + (SLOT + GAP) * 2, y, '잠수', 'S', canHide(g) ? 1 - Math.max(0, k.diveCool) / DIVE.cool : 0, 196);
  slot(c, x0 + (SLOT + GAP) * 3, y, '해일', 'E', k.rage / WAVE.rage, 190);
}
