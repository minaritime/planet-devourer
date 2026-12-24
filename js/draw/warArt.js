/**
 * 나라 지역의 새 군대 그림(옆모습, 앞이 +x, 몸 반지름 1).
 * 배는 y = WATERLINE 이 수면이다. 육지 시설은 바닥이 sit(정의의 값)이다.
 * 전투기, 공격 헬기, 전차와 해안 건물은 도시와 도로 그림을 그대로 쓴다.
 */
import { box, poly, oval } from './pen.js';
import { WATERLINE } from '../data/war.js';

const { sin } = Math;
const STEEL = 210;
const HOT = 'hsl(48 100% 72%)';
const RED = 'hsl(0 100% 62%)';

/** 함포 포탑: 둥근 덮개에 긴 포신 */
function turret(p, x, y, s, angle = -0.12) {
  const { c } = p;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  p.body(box(0, -0.035 * s, 0.55 * s, 0.07 * s, 0.02), { x: 0.25 * s, y: 0, r: 0.3 * s, h: STEEL, w: 0.025 });
  c.restore();
  p.body((x0) => { x0.moveTo(x - 0.2 * s, y + 0.08 * s); x0.quadraticCurveTo(x - 0.18 * s, y - 0.12 * s, x + 0.08 * s, y - 0.12 * s); x0.quadraticCurveTo(x + 0.22 * s, y - 0.06 * s, x + 0.22 * s, y + 0.08 * s); x0.closePath(); }, { x, y, r: 0.25 * s, h: STEEL, w: 0.03 });
}

/** 배 몸통: 뱃머리가 높고 뾰족하며 고물은 평평하다 */
function hull(p, len, top, h = STEEL) {
  p.body(poly([-len, top], [len * 0.82, top - 0.06], [len, top - 0.16], [len * 0.9, WATERLINE + 0.05], [-len * 0.95, WATERLINE + 0.05], [-len * 1.02, top + 0.02]), { x: 0, y: top, r: len, h, flat: true, w: 0.035 });
  p.fill(box(-len * 0.95, WATERLINE - 0.04, len * 1.85, 0.09, 0.01), p.pal.dark(h));
  // 배 옆의 선 번호판 대신 흰 띠
  p.line((x) => { x.moveTo(-len * 0.9, top + 0.1); x.lineTo(len * 0.8, top + 0.06); }, { w: 0.02, glow: 0, color: p.pal.light(h) });
}

/** 레이더 돛대: 꼭대기 접시가 돈다 */
function mast(p, x, y, height, t) {
  p.line((x0) => { x0.moveTo(x, y); x0.lineTo(x, y - height); x0.moveTo(x - 0.12, y - height * 0.6); x0.lineTo(x + 0.12, y - height * 0.6); }, { w: 0.035, glow: 0.05 });
  const w = 0.16 * Math.abs(sin(t * Math.PI * 2));
  p.body(oval(x, y - height, 0.03 + w, 0.05), { x, y: y - height, r: 0.12, h: STEEL, w: 0.02 });
  p.dot(x, y - height - 0.08, 0.03, RED, 0.6);
}

export const warArt = {
  /** 구축함: 앞에 포탑 하나, 가운데 각진 함교와 레이더 돛대, 뒤에 미사일 발사구 */
  destroyer(p, c, t) {
    hull(p, 2.25, -0.05);
    p.body(poly([-0.6, -0.05], [-0.5, -0.5], [0.45, -0.5], [0.7, -0.05]), { x: 0, y: -0.3, r: 0.8, h: STEEL, flat: true, w: 0.03 });
    p.body(poly([-0.1, -0.5], [0.0, -0.78], [0.42, -0.78], [0.52, -0.5]), { x: 0.2, y: -0.65, r: 0.4, h: STEEL, flat: true, w: 0.03 });
    for (let i = 0; i < 4; i++) p.fill(box(0.06 + i * 0.09, -0.74, 0.06, 0.05, 0.01), HOT, 0.3);
    mast(p, 0.2, -0.78, 0.55, t);
    turret(p, 1.35, -0.12, 1);
    p.body(box(-1.6, -0.24, 0.6, 0.18, 0.02), { x: -1.3, y: -0.15, r: 0.4, h: STEEL, w: 0.025 });
    for (let i = 0; i < 4; i++) p.fill(box(-1.55 + i * 0.14, -0.22, 0.09, 0.05, 0.01), p.pal.dark(STEEL));
  },

  /** 연합 기함: 큰 전함. 포탑 셋, 높은 탑 함교, 굴뚝 연기 */
  flagship(p, c, t) {
    hull(p, 2.45, -0.1, STEEL + 10);
    p.body(poly([-1.1, -0.1], [-0.95, -0.55], [0.75, -0.55], [0.95, -0.1]), { x: -0.1, y: -0.35, r: 1.1, h: STEEL + 10, flat: true, w: 0.03 });
    // 탑 함교
    p.body(poly([-0.25, -0.55], [-0.2, -1.25], [0.12, -1.35], [0.3, -1.25], [0.38, -0.55]), { x: 0.05, y: -0.95, r: 0.6, h: STEEL + 10, flat: true, w: 0.03 });
    for (let i = 0; i < 3; i++) p.fill(box(-0.14, -1.18 + i * 0.16, 0.42, 0.06, 0.01), HOT, 0.35);
    mast(p, 0.05, -1.35, 0.45, t);
    // 굴뚝과 연기
    p.body(poly([-0.75, -0.55], [-0.7, -0.95], [-0.45, -0.95], [-0.4, -0.55]), { x: -0.58, y: -0.75, r: 0.3, h: STEEL - 10, flat: true, w: 0.03 });
    for (let i = 0; i < 3; i++) {
      const k = (t + i / 3) % 1;
      c.globalAlpha = (1 - k) * 0.45;
      p.fill(oval(-0.58 - k * 0.5, -1.0 - k * 0.55, 0.1 + k * 0.18, 0.08 + k * 0.12), 'hsl(220 10% 40%)');
      c.globalAlpha = 1;
    }
    turret(p, 1.55, -0.2, 1.25);
    turret(p, 1.0, -0.6, 1.1, -0.2);
    turret(p, -1.6, -0.2, 1.25, 0.12);
    // 갑판의 붉은 경고등
    for (const x of [-2.1, -1.0, 0.6, 2.0]) p.dot(x, -0.14, 0.035, RED, 0.5 + 0.5 * sin(t * Math.PI * 4 + x));
  },

  /** 해안포: 모래주머니 둔덕 위 콘크리트 포대와 긴 포신 */
  battery(p, c, t) {
    p.body((x) => { x.moveTo(-1.3, 0.8); x.quadraticCurveTo(-1.1, 0.25, -0.4, 0.2); x.lineTo(0.5, 0.2); x.quadraticCurveTo(1.2, 0.25, 1.35, 0.8); x.closePath(); }, { x: 0, y: 0.5, r: 1.2, h: 35, flat: true, w: 0.03 });
    c.save();
    c.translate(0.1, -0.15);
    c.rotate(-0.42);
    p.body(box(0, -0.06, 1.35, 0.12, 0.02), { x: 0.6, y: 0, r: 0.6, h: STEEL, w: 0.03 });
    p.body(box(1.2, -0.08, 0.18, 0.16, 0.02), { x: 1.3, y: 0, r: 0.2, h: STEEL, w: 0.025 });
    c.restore();
    p.body((x) => { x.moveTo(-0.7, 0.25); x.lineTo(-0.55, -0.35); x.quadraticCurveTo(0.1, -0.55, 0.55, -0.3); x.lineTo(0.7, 0.25); x.closePath(); }, { x: 0, y: -0.1, r: 0.7, h: STEEL - 15, w: 0.035 });
    p.fill(box(-0.35, -0.2, 0.45, 0.07, 0.01), HOT, 0.3);
  },

  /** 미사일 발사대 차량: 바퀴 여섯, 운전석, 세워지는 발사관 */
  launcher(p, c, t) {
    p.body(box(-1.6, 0.05, 3.2, 0.4, 0.06), { x: 0, y: 0.25, r: 1.6, h: 95, flat: true, w: 0.03 });
    p.body(poly([1.0, 0.05], [1.05, -0.45], [1.5, -0.45], [1.7, -0.1], [1.7, 0.1]), { x: 1.35, y: -0.15, r: 0.5, h: 95, w: 0.03 });
    p.fill(poly([1.12, -0.38], [1.45, -0.38], [1.58, -0.12], [1.12, -0.12]), HOT, 0.25);
    for (const x of [-1.2, -0.75, -0.3, 0.45, 0.9, 1.35]) {
      p.body(oval(x, 0.55, 0.2, 0.2), { x, y: 0.55, r: 0.2, h: 220, w: 0.025 });
      p.dot(x, 0.55, 0.06, p.pal.light(220), 0);
    }
    // 발사관이 천천히 일어섰다 눕는다
    const lift = 0.25 + 0.3 * (0.5 + 0.5 * sin(t * Math.PI * 2));
    c.save();
    c.translate(-1.3, -0.05);
    c.rotate(-lift);
    p.body(box(0, -0.16, 2.3, 0.32, 0.08), { x: 1.1, y: 0, r: 1.1, h: 100, w: 0.03 });
    p.fill(poly([2.3, -0.13], [2.55, 0], [2.3, 0.13]), RED, 0.3);
    c.restore();
  },
};
