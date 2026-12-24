/** 하수구 통로 위의 동물(왜가리, 너구리). 자세(pose)가 있으면 멀리 뻗는 부분은 poses.js 가 따로 그린다 */
import { TAU } from '../util.js';
import { blobPath, ribbon, oval, poly } from './pen.js';
import { wave, open, withAlpha, joint, step, limb, smooth } from './sewerKit.js';

const { sin, cos, max } = Math;
const INK = '#0a0d14';

/** 왜가리 목이 몸에 붙는 자리와 평소 머리 자리 */
export const HERON_NECK_BASE = [0.5, -0.4];
export const HERON_HEAD_REST = [0.82, -2.2];
export const HERON_BEAK = 1.1;
export const HERON_G = 2.45;
/** 비둘기 발바닥 높이(sit) */
export const PIGEON_G = 0.72;
/** 너구리 발바닥 높이(sit) */
export const RACCOON_G = 0.95;
/** 너구리 앞발이 몸에 붙는 자리(엎드린 정도 lie 에 따라 내려간다) */
export const raccoonShoulder = (pose) => [0.55, -0.1 + pose * 0.34];

/** 왜가리 목: 흰 목에 검은 줄점 */
export function heronNeck(p, c, neck) {
  p.body((x) => blobPath(x, ribbon(neck, (u) => 0.22 - u * 0.1)), { x: neck[0][0], y: neck[0][1], r: 1, h: p.hue });
  withAlpha(c, 0.75, () => p.fill((x) => blobPath(x, ribbon(neck, (u) => 0.17 - u * 0.08)), p.pal.accent(p.hue, 90)));
  for (let i = 3; i < neck.length - 4; i += 2) {
    const [x0, y0] = neck[i];
    p.fill(oval(x0 + 0.07, y0 + 0.02, 0.022, 0.045, 0.3), INK);
  }
}

/** 왜가리 머리: (0,0)이 머리 가운데, 부리가 +x. a 만큼 돌린다 */
export function heronHead(p, c, hx, hy, a, b) {
  c.save();
  c.translate(hx, hy);
  c.rotate(a);
  p.line(open([[-0.1, -0.08], [-0.45, -0.06 + b * 0.03], [-0.9, 0.04 + b * 0.06]]), { w: 0.045, glow: 0.05, color: INK });
  p.line(open([[-0.1, -0.04], [-0.4, b * 0.03], [-0.75, 0.1 + b * 0.05]]), { w: 0.03, glow: 0.05, color: INK });
  p.body(poly([0.12, -0.08], [HERON_BEAK, 0.12], [0.12, 0.08]), { x: 0.5, y: 0, r: 0.5, h: 42, w: 0.04 });
  p.line((x) => { x.moveTo(0.12, 0.01); x.lineTo(0.95, 0.1); }, { w: 0.015, glow: 0, color: p.pal.dark(42) });
  p.body(oval(0, 0, 0.21, 0.15, 0.1), { x: 0, y: 0, r: 0.2, h: p.hue });
  withAlpha(c, 0.8, () => p.fill(oval(0.02, 0.03, 0.18, 0.1, 0.1), p.pal.accent(p.hue, 92)));
  p.fill((x) => { x.moveTo(0.1, -0.09); x.quadraticCurveTo(-0.05, -0.17, -0.22, -0.05); x.lineTo(-0.16, 0); x.quadraticCurveTo(-0.02, -0.07, 0.1, -0.04); x.closePath(); }, INK);
  p.eye(0.08, -0.035, 0.045, 0.3);
  c.restore();
}

/** 목 밑에서 머리까지 S자로 접히는 목 줄. 머리가 가까우면 더 많이 접힌다 */
export function heronNeckPath(head, sway = 0) {
  const [bx, by] = HERON_NECK_BASE;
  const [hx, hy] = head;
  const dx = hx - bx;
  const dy = hy - by;
  const d = Math.hypot(dx, dy) || 1;
  const slack = max(0, 2.3 - d) * 0.45 + 0.08;
  const nx = -dy / d;
  const ny = dx / d;
  const at = (k, off) => [bx + dx * k + nx * off, by + dy * k + ny * off];
  return smooth([[bx, by], at(0.3, slack + sway), at(0.62, -slack), at(0.85, slack * 0.4), [hx, hy]], 5);
}

export const sewerArt3 = {
  /** 왜가리: 회색 몸, 흰 목의 검은 줄점, 검은 눈썹줄과 댕기, 노란 단검 부리. pose 가 있으면 목과 머리는 poses.js 가 그린다 */
  heron(p, c, t, variant, pose) {
    const G = HERON_G;
    const b = wave(t);
    const legH = 45;
    // 다리: 발목 마디가 뒤로 살짝 꺾이고 발가락 셋은 앞, 하나는 뒤
    const legDraw = (x0, tone) => {
      const knee = [x0 - 0.1, 1.38];
      limb(p, [[x0, 0.35], knee, [x0 + 0.04, G]], [0.09, 0.07], legH, tone);
      p.dot(knee[0], knee[1], 0.06, p.pal[tone](legH), 0);
      for (const [dx, dy] of [[0.44, 0], [0.34, -0.03], [0.26, 0.02], [-0.24, 0]]) p.line((x) => { x.moveTo(x0 + 0.04, G - 0.02); x.lineTo(x0 + 0.04 + dx, G + dy - 0.01); }, { w: 0.035, glow: 0.04, color: p.pal[tone](legH) });
    };
    legDraw(-0.34, 'dark');
    const head = [HERON_HEAD_REST[0] + b * 0.16, HERON_HEAD_REST[1] + cos(TAU * t) * 0.04];
    if (pose === undefined) heronNeck(p, c, heronNeckPath(head, b * 0.05));
    // 몸통, 가슴 장식깃, 접은 날개와 늘어진 검은 날개깃
    p.body(oval(-0.25, -0.02, 1.12, 0.6, -0.32), { x: -0.25, y: -0.1, r: 1.1, h: p.hue });
    for (const dx of [0, 0.1, 0.2]) p.line(open([[0.45 + dx * 0.5, 0.1], [0.42 + dx, 0.42], [0.35 + dx, 0.66 + b * 0.02]]), { w: 0.03, glow: 0.04, color: p.pal.accent(p.hue, 88) });
    p.body((x) => blobPath(x, [[0.62, -0.45], [0.05, -0.6], [-0.75, -0.3], [-1.7, 0.4], [-1.4, 0.52], [-0.5, 0.36], [0.3, 0.14]]), { x: -0.4, y: -0.2, r: 1.1, h: p.hue + 5 });
    p.fill((x) => blobPath(x, [[-0.65, 0.1], [-1.7, 0.4], [-1.42, 0.52], [-0.6, 0.34]]), p.pal.dark(p.hue));
    for (const k of [0.12, 0.24, 0.36]) p.line(open([[0.35 - k, -0.34 + k * 0.6], [-0.4 - k * 0.5, -0.08 + k * 0.6], [-1.2, 0.32 + k * 0.15]]), { w: 0.02, glow: 0, color: p.pal.accent(p.hue, 80) });
    p.fill(oval(0.55, -0.26, 0.13, 0.22, 0.2), INK);
    legDraw(-0.08, 'mid');
    if (pose === undefined) heronHead(p, c, head[0], head[1], 0, b);
  },

  /**
   * 너구리(우리나라 너구리): 둥글고 북슬한 몸, 짧고 검은 다리, 어깨의 검은 띠, 짧은 털 꼬리,
   * 눈 둘레의 검은 반점과 흰 뺨 털, 둥근 귀. pose(0~1)는 통로 끝에 엎드린 정도.
   * 1 이면 가까운 앞발을 내려 물속을 휘젓는다(앞발은 poses.js)
   */
  raccoon(p, c, t, variant, pose = 0) {
    const G = RACCOON_G;
    const walk = pose > 0 ? 0 : 1;
    const bob = sin(TAU * t * 2) * 0.03 * walk + pose * 0.34;
    const fur = p.hue;
    const legDark = (tone) => (tone === 'dark' ? p.pal.dark(fur) : p.pal.mid(fur - 8));
    const leg = (top, foot, tone, back) => {
      limb(p, [top, joint(top, foot, 0.42, back ? -1 : 1), foot], [0.22, 0.17], fur - 8, tone);
      p.fill(oval(foot[0] + 0.05, foot[1] - 0.03, 0.12, 0.06), legDark(tone));
    };
    const legs = (k, far) => {
      const tone = far ? 'dark' : 'mid';
      const dx = far ? -0.12 : 0;
      // 엎드리면 발은 그대로 두고 몸만 낮아져 다리가 접힌다
      const ff = pose > 0 ? [0.7 + dx, G] : step(0.55 + dx, G, t, k, 0.2 * walk, 0.14);
      if (!(pose > 0.4 && !far)) leg([0.5 + dx, 0.15 + bob], ff, tone, false);
      const hf = pose > 0 ? [-0.75 + dx, G] : step(-0.55 + dx, G, t, k + 0.5, 0.2 * walk, 0.14);
      leg([-0.55 + dx, 0.15 + bob], hf, tone, true);
    };
    legs(0.5, true);
    // 짧은 털 꼬리: 위쪽이 검다
    const sw = wave(t, 0.2) * 0.06 * walk;
    const tail = smooth([[-0.85, -0.2 + bob], [-1.2, -0.1 + bob], [-1.42, 0.12 + sw + bob * 0.5]], 5);
    p.body((x) => blobPath(x, ribbon(tail, (u) => 0.24 - u * 0.1)), { x: -1.2, y: 0, r: 0.4, h: fur });
    p.fill((x) => blobPath(x, ribbon(tail.slice(3), (u) => 0.1 - u * 0.04).map(([x0, y0]) => [x0, y0 - 0.08])), p.pal.dark(fur));
    legs(0, false);
    // 몸통: 털이 길어 둥글고, 배 아래 털이 들쭉날쭉하다
    const fluff = [];
    for (let i = 0; i <= 18; i++) {
      const a = (i / 18) * TAU;
      const r = 1 + (i % 2 ? 0.05 : -0.03);
      fluff.push([-0.1 + cos(a) * 0.92 * r, -0.12 + bob + sin(a) * (sin(a) < 0 ? 0.5 - pose * 0.15 : 0.42) * r]);
    }
    p.body((x) => blobPath(x, fluff), { x: -0.1, y: -0.4 + bob, r: 1.1, h: fur });
    withAlpha(c, 0.7, () => p.fill((x) => blobPath(x, [[0.15, -0.6 + bob], [0.45, -0.45 + bob], [0.55, 0.05 + bob], [0.35, 0.15 + bob], [0.2, -0.3 + bob], [-0.6, -0.42 + bob], [-0.5, -0.55 + bob]]), p.pal.dark(fur)));
    // 머리: 엎드리면 물을 내려다본다
    c.save();
    c.translate(0.95, -0.42 + bob);
    c.rotate(pose * 0.45 + wave(t, 0.3) * 0.03 * walk);
    c.scale(1.15, 1.15);
    const ear = (x0, rim) => {
      p.body((x) => blobPath(x, [[x0 - 0.14, -0.16], [x0 - 0.08, -0.42], [x0 + 0.06, -0.4], [x0 + 0.1, -0.14]]), { y: -0.3, r: 0.2, h: fur, rim });
      p.fill((x) => blobPath(x, [[x0 - 0.09, -0.36], [x0 - 0.05, -0.44], [x0 + 0.05, -0.42], [x0 + 0.06, -0.34]]), p.pal.dark(fur));
    };
    ear(-0.22, p.pal.mid(fur));
    // 뺨 털이 옆으로 부푼 넓은 얼굴과 짧고 뾰족한 주둥이
    p.body((x) => blobPath(x, [[-0.3, -0.18], [-0.05, -0.3], [0.25, -0.22], [0.48, -0.06], [0.62, 0.04], [0.5, 0.12], [0.2, 0.16], [0.0, 0.3], [-0.2, 0.26], [-0.36, 0.08]]), { x: 0.05, y: -0.05, r: 0.5, h: fur });
    ear(0.0, p.pal.rim);
    p.fill((x) => blobPath(x, [[0.0, 0.08], [0.3, 0.04], [0.5, 0.1], [0.25, 0.18], [0.0, 0.28], [-0.12, 0.2]]), p.pal.accent(fur, 88));
    p.fill((x) => blobPath(x, [[-0.02, -0.2], [0.22, -0.2], [0.36, -0.1], [0.12, -0.12]]), p.pal.accent(fur, 88));
    // 눈 둘레의 검은 반점이 뺨 아래로 흘러내린다
    p.fill((x) => blobPath(x, [[0.0, -0.1], [0.22, -0.14], [0.34, -0.04], [0.24, 0.06], [0.08, 0.14], [-0.04, 0.12], [-0.06, 0.0]]), INK);
    p.eye(0.2, -0.06, 0.045, 0.3);
    p.dot(0.62, 0.04, 0.05, INK, 0);
    p.line(open([[0.58, 0.1], [0.48, 0.13], [0.38, 0.12]]), { w: 0.02, glow: 0, color: INK });
    c.restore();
  },
  /**
   * 비둘기(집비둘기): 청회색 몸, 짙은 머리, 목의 초록·보랏빛 윤기, 날개의 검은 띠 두 줄,
   * 꼬리 끝의 검은 띠, 주황 눈, 흰 콧등이 붙은 짧은 부리, 붉은 다리.
   * 걸을 때 머리를 앞으로 내밀었다 멈추기를 되풀이한다. pose: PIGEON_PECK 쪼기, PIGEON_WING_UP/DOWN 날갯짓
   */
  pigeon(p, c, t, variant, pose) {
    const G = PIGEON_G;
    const fly = pose !== undefined && pose > 0.5;
    const peck = pose !== undefined && !fly && pose > 0.1;
    const up = pose !== undefined && pose < 0.9;
    const legH = 355;
    const wingH = p.hue + 5;
    // 머리 까딱: 앞으로 쑥 내밀고 몸이 따라오는 동안 머리는 멈춰 있다
    const ph = (t * 2) % 1;
    const bob = fly || peck ? 0 : (ph < 0.35 ? ph / 0.35 : 1 - (ph - 0.35) / 0.65) * 0.16;
    // 펼친 날개: 어깨에서 넓게 시작해 앞 가장자리는 곧고, 뒤 가장자리는 첫째날개깃이 손가락처럼 갈라진다
    const wing = (far) => {
      const k = up ? -1 : 0.8;
      const pt = (x, y) => [x, y * k];
      const outline = [pt(0.32, 0.12), pt(0.12, 0.7), pt(-0.18, 1.25), pt(-0.42, 1.38), pt(-0.5, 1.18), pt(-0.66, 1.12), pt(-0.68, 0.92), pt(-0.82, 0.82), pt(-0.78, 0.62), pt(-0.62, 0.3), pt(-0.45, 0.05)];
      p.body((x) => blobPath(x, outline), { x: -0.2, y: 0.6 * k, r: 0.9, h: wingH, rim: far ? p.pal.mid(wingH) : undefined });
      p.fill((x) => blobPath(x, [pt(-0.08, 1.0), pt(-0.18, 1.25), pt(-0.42, 1.38), pt(-0.5, 1.18), pt(-0.66, 1.12), pt(-0.68, 0.92), pt(-0.82, 0.82), pt(-0.6, 0.78), pt(-0.3, 0.86)]), p.pal.dark(wingH));
      // 날개덮깃의 검은 띠 두 줄
      for (const d of [0, 0.14]) p.line(open([pt(0.12 - d, 0.3 + d * 0.3), pt(-0.18 - d, 0.42 + d * 0.5), pt(-0.45 - d, 0.4 + d * 0.6)]), { w: 0.04, glow: 0, color: INK });
    };
    if (fly) wing(true);
    if (!fly) {
      // 붉은 다리 둘과 앞으로 벌린 발가락
      for (const [k, tone] of [[0.5, 'dark'], [0, 'mid']]) {
        const foot = peck ? [0.12 + k * 0.1, G] : step(0.1, G, t, k, 0.16, 0.12);
        limb(p, [[0.05, 0.3], foot], 0.055, legH, tone);
        for (const [dx, dy] of [[0.18, 0], [0.12, 0.02], [-0.1, 0]]) p.line((x) => { x.moveTo(foot[0], foot[1]); x.lineTo(foot[0] + dx, foot[1] + dy); }, { w: 0.03, glow: 0, color: p.pal[tone](legH) });
      }
    }
    // 꼬리: 끝에 검은 띠
    const tailY = fly ? 0 : -0.05;
    p.body((x) => blobPath(x, [[-0.5, tailY - 0.12], [-1.12, tailY - 0.16], [-1.18, tailY + 0.1], [-0.5, tailY + 0.12]]), { x: -0.8, y: tailY, r: 0.5, h: wingH });
    p.fill((x) => blobPath(x, [[-0.98, tailY - 0.15], [-1.12, tailY - 0.16], [-1.18, tailY + 0.1], [-1.02, tailY + 0.1]]), p.pal.dark(wingH));
    // 몸통과 가슴
    p.body(oval(-0.08, 0.02, 0.66, 0.4, fly ? 0 : -0.1), { x: -0.08, y: -0.15, r: 0.7, h: p.hue });
    withAlpha(c, 0.55, () => p.fill(oval(0.2, 0.08, 0.36, 0.26, -0.2), p.pal.accent(p.hue, 82)));
    if (!fly) {
      // 접은 날개와 검은 띠 두 줄
      p.body((x) => blobPath(x, [[0.32, -0.22], [-0.1, -0.34], [-0.8, -0.14], [-0.9, 0.02], [-0.3, 0.12], [0.22, 0.04]]), { x: -0.2, y: -0.2, r: 0.7, h: wingH });
      for (const k of [0, 0.13]) p.line(open([[0.05 - k, -0.26 + k * 0.3], [-0.12 - k, -0.06 + k * 0.4], [-0.22 - k, 0.08]]), { w: 0.045, glow: 0, color: INK });
    }
    // 목: 초록과 보랏빛 윤기
    const hx = peck ? 0.62 : 0.5 + bob;
    const hy = peck ? 0.38 : fly ? -0.22 : -0.5;
    p.body((x) => blobPath(x, ribbon([[0.2, -0.12], [(0.2 + hx) / 2 + 0.04, (hy - 0.12) / 2], [hx, hy]], () => 0.17)), { x: hx * 0.6, y: hy * 0.6, r: 0.4, h: p.hue - 15 });
    withAlpha(c, 0.7, () => p.fill(oval((0.2 + hx) / 2 + 0.04, (hy - 0.12) / 2 + 0.03, 0.1, 0.14, 0.3), p.pal.accent(150, 62)));
    withAlpha(c, 0.55, () => p.fill(oval((0.2 + hx) / 2 - 0.02, (hy - 0.12) / 2 + 0.1, 0.08, 0.1, 0.3), p.pal.accent(290, 62)));
    // 머리, 부리, 흰 콧등, 주황 눈
    c.save();
    c.translate(hx, hy);
    c.rotate(peck ? 0.9 : 0);
    p.fill(poly([0.12, -0.04], [0.34, 0.03], [0.12, 0.06]), p.pal.dark(20));
    p.fill(oval(0.15, -0.04, 0.05, 0.03, 0), p.pal.accent(60, 92));
    p.body(oval(0, 0, 0.17, 0.15, 0), { x: 0, y: -0.05, r: 0.2, h: p.hue - 10 });
    p.dot(0.05, -0.04, 0.045, p.pal.accent(28, 60), 0);
    p.eye(0.05, -0.04, 0.03, 0.3);
    c.restore();
    if (fly) wing(false);
  },
};
