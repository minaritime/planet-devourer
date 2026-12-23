/**
 * 입 그리기 도구. 아래턱은 입꼬리(경첩)를 중심으로 돌아가고, 이빨은 언제나 입 가장자리(잇몸선) 밑에 뿌리를 둔다.
 * 잇몸선은 [시작(경첩), 조절점, 끝(주둥이)] 세 점의 2차 곡선이다.
 */
const TOOTH = '#fff7e6';
const TOOTH_SHADE = 'hsl(36 40% 78%)';
const TOOTH_EDGE = 'hsl(25 35% 28% / .6)';

/** 점을 h 둘레로 a 라디안 돌리는 함수를 만든다 */
export const turnAround = (h, a) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return ([x, y]) => [h[0] + (x - h[0]) * c - (y - h[1]) * s, h[1] + (x - h[0]) * s + (y - h[1]) * c];
};

/**
 * 턱 밑 살갗처럼 늘어나는 돌림: 앞쪽(x1 이상)은 턱과 함께 다 돌고, 뒤쪽(x0 이하)은 거의 그대로다.
 * 몸과 아래턱을 한 윤곽선으로 그릴 때 목 아래가 접히지 않게 한다.
 */
export const stretchAround = (h, a, x0, x1) => ([x, y]) => {
  const w = Math.min(1, Math.max(0, (x - x0) / (x1 - x0)));
  return turnAround(h, a * w)([x, y]);
};

/** 잇몸선 위 u(0~1) 자리와 진행 방향 */
export function gumAt([a, b, c], u) {
  const m = 1 - u;
  const dx = 2 * m * (b[0] - a[0]) + 2 * u * (c[0] - b[0]);
  const dy = 2 * m * (b[1] - a[1]) + 2 * u * (c[1] - b[1]);
  const len = Math.hypot(dx, dy) || 1;
  return {
    x: m * m * a[0] + 2 * m * u * b[0] + u * u * c[0],
    y: m * m * a[1] + 2 * m * u * b[1] + u * u * c[1],
    tx: dx / len,
    ty: dy / len,
  };
}

/** 입속: 위 잇몸선과 아래 잇몸선 사이를 어둡게 채우고 혀를 놓는다 */
export function mouthInside(p, up, low, hue) {
  const { c } = p;
  const [h] = up;
  const front = [(up[2][0] + low[2][0]) / 2, (up[2][1] + low[2][1]) / 2];
  c.beginPath();
  c.moveTo(...up[0]);
  c.quadraticCurveTo(...up[1], ...up[2]);
  c.lineTo(...low[2]);
  c.quadraticCurveTo(...low[1], ...low[0]);
  c.closePath();
  const g = c.createRadialGradient(front[0], front[1], 0.05, h[0], h[1], Math.hypot(front[0] - h[0], front[1] - h[1]) * 1.1);
  g.addColorStop(0, 'hsl(348 70% 30%)');
  g.addColorStop(0.55, 'hsl(345 80% 13%)');
  g.addColorStop(1, '#0c0207');
  c.fillStyle = g;
  c.fill();
  // 목구멍 안쪽에서 비치는 빛
  const t = gumAt(low, 0.18);
  c.beginPath();
  c.arc(t.x, t.y - 0.06, 0.11, 0, Math.PI * 2);
  c.fillStyle = `hsl(${hue} 100% 60% / .35)`;
  c.fill();
  // 혀는 아래턱 잇몸 안쪽에 얹힌다
  const m = gumAt(low, 0.52);
  c.beginPath();
  c.ellipse(m.x - m.ty * -0.05, m.y - 0.05, 0.24, 0.07, Math.atan2(m.ty, m.tx), 0, Math.PI * 2);
  c.fillStyle = 'hsl(352 62% 44%)';
  c.fill();
}

/**
 * 잇몸선을 따라 이빨을 심는다. side 는 이빨이 자라는 쪽(진행 방향 기준 1: 오른쪽, -1: 왼쪽).
 * 앞쪽 이빨일수록 크고, fangs 번째 이빨은 송곳니로 더 길다. 이빨 끝은 목구멍 쪽으로 조금 휜다.
 */
export function teethAlong(p, gum, { n, from = 0.3, to = 0.94, size, fangs = [], fangScale = 1.75, side, shift = 0 }) {
  const { c } = p;
  // 잇몸선 바깥(제 턱 쪽)은 잘라 내서 뿌리는 턱 속에 숨고, 이빨 끝은 반대쪽 턱 위로 겹쳐 보인다
  const a = gumAt(gum, 0);
  const b = gumAt(gum, 1);
  const [h, ctrl, tip] = gum;
  c.save();
  c.beginPath();
  c.moveTo(h[0] - a.tx * 2, h[1] - a.ty * 2);
  c.lineTo(...h);
  c.quadraticCurveTo(...ctrl, ...tip);
  c.lineTo(tip[0] + b.tx * 2, tip[1] + b.ty * 2);
  c.lineTo(tip[0] + b.tx * 2 - b.ty * side * 3, tip[1] + b.ty * 2 + b.tx * side * 3);
  c.lineTo(h[0] - a.tx * 2 - a.ty * side * 3, h[1] - a.ty * 2 + a.tx * side * 3);
  c.closePath();
  c.clip();
  for (let i = 0; i < n; i++) {
    // shift 0.5 면 이빨 사이사이에 놓여 위아래가 엇갈려 맞물린다
    const u = from + (to - from) * (n === 1 ? 1 : (i + shift) / (n - 1 + shift * 2));
    const q = gumAt(gum, u);
    const nx = -q.ty * side;
    const ny = q.tx * side;
    const k = size * (0.65 + 0.55 * u) * (fangs.includes(i) ? fangScale : 1);
    const bw = k * (fangs.includes(i) ? 0.36 : 0.42);
    // 뿌리는 잇몸선 밖으로 조금 넘겨 잘린 자리가 보이지 않게 한다
    const rx = q.x - nx * k * 0.2;
    const ry = q.y - ny * k * 0.2;
    const b1 = [rx - q.tx * bw, ry - q.ty * bw];
    const b2 = [rx + q.tx * bw, ry + q.ty * bw];
    const tip = [q.x + nx * k - q.tx * k * 0.28, q.y + ny * k - q.ty * k * 0.28];
    c.beginPath();
    c.moveTo(...b1);
    c.quadraticCurveTo(b1[0] + nx * k * 0.6, b1[1] + ny * k * 0.6, ...tip);
    c.quadraticCurveTo(b2[0] + nx * k * 0.45 - q.tx * k * 0.1, b2[1] + ny * k * 0.45 - q.ty * k * 0.1, ...b2);
    c.closePath();
    const g = c.createLinearGradient(b1[0], b1[1], b2[0], b2[1]);
    g.addColorStop(0, TOOTH);
    g.addColorStop(1, TOOTH_SHADE);
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = TOOTH_EDGE;
    c.lineWidth = 0.014;
    c.stroke();
  }
  c.restore();
}
