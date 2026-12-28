/** 시험용 임시 장식 그림(?test&fakedecor 일 때만): 원화가 오기 전에 자리와 흔들림을 보려고 단순한 모양으로 그린다 */
import { DECOR } from './decorData.js';

const SHAPE = { tall: [40, 160], floor: [120, 60], rock: [120, 90], float: [70, 50] };

function paint(d, i) {
  const [w, h] = SHAPE[d.place];
  const can = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const c = can.getContext('2d');
  const hue = (i * 47) % 360;
  c.fillStyle = d.place === 'rock' ? `hsl(30,8%,${30 + (i % 4) * 6}%)` : `hsl(${hue},35%,45%)`;
  c.strokeStyle = 'rgba(230,225,200,0.6)';
  c.lineWidth = 3;
  c.beginPath();
  if (d.place === 'tall') {
    c.moveTo(w / 2 - 4, h);
    for (let k = 0; k <= 6; k++) c.lineTo(w / 2 + (k % 2 ? 14 : -14), h - (h * k) / 6);
    c.lineTo(w / 2 + 4, h);
  } else if (d.place === 'float') c.ellipse(w / 2, h / 2, w / 2 - 3, h / 2 - 3, 0, 0, Math.PI * 2);
  else { c.moveTo(3, h); c.quadraticCurveTo(w * 0.2, 3, w / 2, 6); c.quadraticCurveTo(w * 0.9, 4, w - 3, h); }
  c.closePath();
  c.fill();
  c.stroke();
  return can;
}

export const fakeDecor = () => DECOR.map((d, i) => [d.key, paint(d, i)]);
