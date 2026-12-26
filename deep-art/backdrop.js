/** 뒤 배경, 앞 바위, 떠다니는 알갱이. 물고기 층의 앞뒤에 그린다 */
const TAU = Math.PI * 2;
const FRONT = { ratio: 1.55, height: 0.3 };

const makeMotes = (n, near) => Array.from({ length: n }, () => ({
  x: Math.random(), y: Math.random(), r: near ? 2 + Math.random() * 5 : 0.8 + Math.random() * 1.8,
  drift: 0.004 + Math.random() * 0.01, sway: Math.random() * TAU, squash: 0.45 + Math.random() * 0.5,
  depth: near ? 1.25 + Math.random() * 0.4 : 0.5 + Math.random() * 0.4,
}));
const farMotes = makeMotes(70, false);
const nearMotes = makeMotes(16, true);
const wrap = (v, size) => ((v % size) + size) % size;

function drawMotes(c, motes, cam, view, time, color) {
  c.fillStyle = color;
  for (const m of motes) {
    const w = view.w + 60;
    const h = view.h + 60;
    const x = wrap(m.x * w - cam.x * m.depth + Math.sin(time * 0.3 + m.sway) * 14, w) - 30;
    const y = wrap((m.y + time * m.drift) * h - cam.y * m.depth, h) - 30;
    c.beginPath();
    c.ellipse(x, y, m.r, m.r * m.squash, m.sway + time * 0.2, 0, TAU);
    c.fill();
  }
}

/** 가장자리가 부드러운 빛줄기 한 장을 미리 만들어 두고 기울여 쓴다 */
function makeBeam() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const c = canvas.getContext('2d');
  const across = c.createLinearGradient(0, 0, 128, 0);
  for (let i = 0; i <= 8; i++) across.addColorStop(i / 8, `rgba(130,178,166,${Math.sin((Math.PI * i) / 8) ** 2})`);
  c.fillStyle = across;
  c.fillRect(0, 0, 128, 256);
  c.globalCompositeOperation = 'destination-in';
  const down = c.createLinearGradient(0, 0, 0, 256);
  down.addColorStop(0, 'rgba(0,0,0,1)');
  down.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = down;
  c.fillRect(0, 0, 128, 256);
  return canvas;
}
const beam = makeBeam();

function drawBeams(c, view, time) {
  c.save();
  c.globalCompositeOperation = 'screen';
  for (let i = 0; i < 4; i++) {
    const wide = 240 + 90 * Math.sin(i * 3.1);
    const x = view.w * (0.36 + i * 0.13) + Math.sin(time * 0.13 + i * 2) * 40;
    c.save();
    c.globalAlpha = 0.085 + 0.035 * Math.sin(time * 0.4 + i * 1.7);
    c.transform(1, 0, -0.24, 1, x, 0);
    c.drawImage(beam, -wide / 2, 0, wide, view.h * 0.8);
    c.restore();
  }
  c.restore();
}

export function drawBack(c, images, world, cam, view, time) {
  c.drawImage(images.sea, -cam.x, -cam.y, world.w, world.h);
  drawBeams(c, view, time);
  drawMotes(c, farMotes, cam, view, time, 'rgba(168,164,140,0.3)');
}

/** 앞 바위는 카메라보다 빨리 움직여 깊이를 만든다 */
export function drawFront(c, images, world, cam, view, time) {
  const w = world.w * FRONT.ratio;
  const h = world.h * FRONT.height;
  const room = Math.max(1, world.w - view.w);
  const x = -(cam.x / room) * (w - view.w);
  const y = view.h - h * 0.62 + (world.h - view.h - cam.y) * 1.3;
  c.drawImage(images.rocks, x, y, w, h);
  drawMotes(c, nearMotes, cam, view, time, 'rgba(120,122,108,0.13)');
  const edge = c.createRadialGradient(view.w / 2, view.h * 0.46, view.h * 0.42, view.w / 2, view.h / 2, view.w * 0.68);
  edge.addColorStop(0, 'rgba(4,10,13,0)');
  edge.addColorStop(1, 'rgba(4,10,13,0.62)');
  c.fillStyle = edge;
  c.fillRect(0, 0, view.w, view.h);
}
